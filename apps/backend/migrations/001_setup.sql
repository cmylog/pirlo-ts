-- The first experimental version may already have created this table.
CREATE TABLE IF NOT EXISTS profiles (
    user_id text PRIMARY KEY,
    display_name varchar(80) NOT NULL
);

---- create above / drop below ----

DROP TABLE profiles;
