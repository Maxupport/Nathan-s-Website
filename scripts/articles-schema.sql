-- Isolated from Museum public tables. Run with the migration owner only.
BEGIN;
CREATE SCHEMA IF NOT EXISTS maxupport_content;
CREATE TABLE IF NOT EXISTS maxupport_content.articles (
  id uuid PRIMARY KEY,
  source_id text UNIQUE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  excerpt text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  tags text[] NOT NULL DEFAULT '{}',
  cover_url text NOT NULL DEFAULT '',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  source_hash text,
  source_status text,
  source_json jsonb
);
CREATE TABLE IF NOT EXISTS maxupport_content.article_revisions (
  article_id uuid NOT NULL REFERENCES maxupport_content.articles(id),
  version integer NOT NULL,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, version)
);
CREATE INDEX IF NOT EXISTS articles_public_date ON maxupport_content.articles (published_at DESC) WHERE status = 'published';
COMMIT;
