-- Each person's chosen portal language, so their emails use it.
ALTER TABLE "User" ADD COLUMN "locale" TEXT;
