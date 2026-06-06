-- O4/O5: store classified sentiment on inbound emails so the handoff queue + replies UI can show it.
ALTER TABLE emails ADD COLUMN IF NOT EXISTS sentiment text;       -- positive | negative | neutral | auto_reply
ALTER TABLE emails ADD COLUMN IF NOT EXISTS intent_summary text;  -- one-line AI summary of the reply
