-- Crear nuevo enum
CREATE TYPE "Role_new" AS ENUM ('ADMIN','CLIENT');

-- Migrar la columna role
ALTER TABLE "User"
  ALTER COLUMN "role" DROP DEFAULT,
  ALTER COLUMN "role" TYPE "Role_new"
    USING (
      CASE
        WHEN "role"::text = 'COACH' THEN 'CLIENT'::text
        ELSE "role"::text
      END
    )::"Role_new",
  ALTER COLUMN "role" SET DEFAULT 'CLIENT';

-- Borrar enum viejo y renombrar
DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";
