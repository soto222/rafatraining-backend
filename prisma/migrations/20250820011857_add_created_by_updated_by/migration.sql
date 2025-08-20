/*
  Warnings:

  - A unique constraint covering the columns `[title]` on the table `Plan` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Plan_title_key" ON "public"."Plan"("title");

-- CreateIndex
CREATE INDEX "Plan_isPublic_idx" ON "public"."Plan"("isPublic");

-- CreateIndex
CREATE INDEX "Plan_title_idx" ON "public"."Plan"("title");

-- CreateIndex
CREATE INDEX "Plan_createdBy_idx" ON "public"."Plan"("createdBy");

-- CreateIndex
CREATE INDEX "Plan_updatedBy_idx" ON "public"."Plan"("updatedBy");
