-- Add the IT administrator role without changing existing users or data.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'IT_ADMIN';
