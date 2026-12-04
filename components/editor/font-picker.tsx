"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import {
  CaretSortIcon,
  CheckIcon,
  LockClosedIcon,
} from "@radix-ui/react-icons";
import { cn } from "@/lib/utils";
import { FREE_FONTS, ALL_FONTS } from "@/constants/fonts";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import {
  beginFontSelection,
  ensureFontLoaded,
  quoteFontFamily,
  requestProUpgrade,
} from "@/lib/editor/font-loader";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

interface FontFamilyPickerProps {
  attribute: string;
  currentFont: string;
  handleAttributeChange: (attribute: string, value: string) => void;
  userId: string;
}

const FontFamilyPicker: React.FC<FontFamilyPickerProps> = ({
  attribute,
  currentFont,
  handleAttributeChange,
  userId,
}) => {
  const isLocalEditor =
    process.env.NEXT_PUBLIC_LOCAL_EDITOR === "true" || userId === "local";
  const [isPaidUser, setIsPaidUser] = useState(isLocalEditor);
  const [open, setOpen] = useState(false);
  const [loadingFont, setLoadingFont] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const supabaseClient = useSupabaseClient();

  useEffect(() => {
    if (isLocalEditor) {
      setIsPaidUser(true);
      return;
    }

    const checkUserStatus = async () => {
      try {
        if (!userId || userId === "guest") {
          setIsPaidUser(false);
          return;
        }
        const { data: profile, error } = await supabaseClient
          .from("profiles")
          .select("paid")
          .eq("id", userId)
          .single();

        if (error) throw error;
        setIsPaidUser(profile?.paid || false);
      } catch (error) {
        console.error("Error checking user status:", error);
      }
    };
    void checkUserStatus();
  }, [userId, supabaseClient, isLocalEditor]);

  // Warm currently selected + free catalogue fonts for immediate preview.
  useEffect(() => {
    const warm = [currentFont, ...FREE_FONTS].filter(Boolean);
    void Promise.all(warm.map((f) => ensureFontLoaded(f)));
  }, [currentFont]);

  const applyFont = async (font: string) => {
    setLoadError("");
    const gen = beginFontSelection();
    setLoadingFont(font);
    // Single history entry — preview refreshes after ensureFontLoaded via canvas-preview.
    handleAttributeChange(attribute, font);
    setOpen(false);
    track(AnalyticsEvents.font_selected, {
      font_category: FREE_FONTS.includes(font) ? "free" : "premium",
    });
    const ok = await ensureFontLoaded(font, {
      weight: 700,
      sizePx: 72,
      signalGeneration: gen,
    });
    setLoadingFont(null);
    if (!ok) {
      setLoadError(
        `Could not load “${font}”. Check your connection and try again.`
      );
      return;
    }
    // Nudge preview remount without a second undo step.
    window.dispatchEvent(
      new CustomEvent("ff-font-ready", { detail: { family: font, gen } })
    );
  };

  const onSelectFree = (font: string) => {
    void applyFont(font);
  };

  const onSelectPremium = (font: string) => {
    if (!isPaidUser) {
      requestProUpgrade();
      setOpen(false);
      return;
    }
    void applyFont(font);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="my-8 flex flex-col items-start justify-start">
        <Label>
          Font Family{" "}
          {!isPaidUser && (
            <span className="ml-2 text-xs text-muted-foreground">
              (6 free fonts available)
            </span>
          )}
        </Label>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "mt-3 w-[200px] justify-between p-2",
              !currentFont && "text-muted-foreground"
            )}
            style={{
              fontFamily: currentFont
                ? `${quoteFontFamily(currentFont)}, sans-serif`
                : undefined,
            }}
            data-testid="font-family-trigger"
            data-current-font={currentFont || ""}
          >
            {loadingFont
              ? `Loading ${loadingFont}…`
              : currentFont
                ? currentFont
                : "Select font family"}
            <CaretSortIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        {loadError ? (
          <p className="mt-2 text-xs text-destructive" role="status">
            {loadError}
          </p>
        ) : null}
      </div>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search font family..." className="h-9" />
          <CommandList>
            <CommandEmpty>No font family found.</CommandEmpty>
            {!isPaidUser && (
              <CommandGroup heading="Free Fonts">
                {FREE_FONTS.map((font) => (
                  <CommandItem
                    value={font}
                    key={font}
                    onSelect={() => onSelectFree(font)}
                    className="hover:cursor-pointer"
                    style={{ fontFamily: `${quoteFontFamily(font)}, sans-serif` }}
                    data-testid={`font-option-${font}`}
                  >
                    {font}
                    <CheckIcon
                      className={cn(
                        "ml-auto h-4 w-4",
                        font === currentFont ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup
              heading={
                isPaidUser
                  ? "All Fonts"
                  : "Premium Fonts (Upgrade to Access)"
              }
            >
              {(isPaidUser
                ? ALL_FONTS
                : ALL_FONTS.filter((f) => !FREE_FONTS.includes(f))
              ).map((font) => (
                <CommandItem
                  value={font}
                  key={font}
                  onSelect={() => onSelectPremium(font)}
                  className={cn(
                    "hover:cursor-pointer",
                    !isPaidUser && "opacity-50"
                  )}
                  style={{
                    fontFamily: isPaidUser
                      ? `${quoteFontFamily(font)}, sans-serif`
                      : undefined,
                  }}
                  data-testid={`font-option-${font}`}
                >
                  {font}
                  {!isPaidUser && (
                    <LockClosedIcon className="ml-auto h-4 w-4" />
                  )}
                  {isPaidUser && (
                    <CheckIcon
                      className={cn(
                        "ml-auto h-4 w-4",
                        font === currentFont ? "opacity-100" : "opacity-0"
                      )}
                    />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default FontFamilyPicker;
