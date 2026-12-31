-- structure for 3 table
-- many-to-many table
CREATE TABLE IF NOT EXISTS COLLECTIONS(
    collection_id TEXT PRIMARY KEY,
    current_version INTEGER NOT NULL CHECK (current_version >= 1)
);

CREATE TABLE IF NOT EXISTS COLLECTION_SNAPSHOTS(
    collection_id TEXT NOT NULL REFERENCES COLLECTIONS(collection_id),
    version INTEGER NOT NULL CHECK (version >= 1),
    embedding_model TEXT NOT NULL,
    PRIMARY KEY (collection_id, version)
);

CREATE TABLE IF NOT EXISTS INDEXED_PASSAGES(
    collection_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    passage_id TEXT NOT NULL,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    passage_text TEXT NOT NULL,
    embedding FLOAT8[] NOT NULL,
    PRIMARY KEY (collection_id, version, passage_id),
    UNIQUE (collection_id, version, ordinal),
    FOREIGN KEY (collection_id, version) REFERENCES collection_snapshots(collection_id, version)
);