export interface Profile {
    id: string;
    username: string;
    full_name: string;
    avatar_url: string;
    images_generated: number;
    paid: boolean;
    subscription_id: string;
    billing_provider?: string | null;
    dodo_customer_id?: string | null;
    dodo_subscription_id?: string | null;
    dodo_product_id?: string | null;
    subscription_status?: string | null;
    subscription_plan?: string | null;
    billing_interval?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
    cancel_at_period_end?: boolean | null;
}

export interface Design {
    id: number;
    creator: string;
    name: string;
    created_at: string;
    image: string;
    text_style: JSON[];
}