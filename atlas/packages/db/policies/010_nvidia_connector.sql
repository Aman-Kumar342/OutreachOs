-- Allow storing the NVIDIA AI key as a per-org connector credential (entered in the UI, not .env).
ALTER TYPE connector_kind ADD VALUE IF NOT EXISTS 'nvidia';
