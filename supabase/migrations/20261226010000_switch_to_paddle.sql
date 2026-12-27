-- ==============================================================================
-- Deskflow — Additive Migration: Add Paddle Billing v2 Columns
-- Safe to run on top of 20261226000000_init_deskflow.sql (preserves existing data)
-- ==============================================================================

-- Workspaces: Paddle customer & subscription identifiers
alter table public.workspaces
  add column if not exists paddle_customer_id text unique,
  add column if not exists paddle_subscription_id text unique;

-- Invoices: Paddle transaction ID + generic payment_url (for Paddle Checkout or custom agency link)
alter table public.invoices
  add column if not exists paddle_transaction_id text unique,
  add column if not exists payment_url text;

-- Backfill payment_url from any existing stripe_payment_url
update public.invoices
   set payment_url = stripe_payment_url
 where payment_url is null
   and stripe_payment_url is not null;

create index if not exists idx_workspaces_paddle_customer on public.workspaces(paddle_customer_id);
create index if not exists idx_workspaces_paddle_sub on public.workspaces(paddle_subscription_id);
create index if not exists idx_invoices_paddle_tx on public.invoices(paddle_transaction_id);
