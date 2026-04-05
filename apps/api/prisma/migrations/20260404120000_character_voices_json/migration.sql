-- Voice casting map per script (VC-SPEC). Safe to apply on empty DB; use `prisma migrate` when migration history is initialized.
ALTER TABLE "Script" ADD COLUMN "characterVoicesJson" TEXT;
