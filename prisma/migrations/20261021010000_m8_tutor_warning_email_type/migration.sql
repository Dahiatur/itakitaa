-- M8: admin-triggered tutor warnings use their own email type so the retry
-- task and audit trail can tell them apart from chat/report alerts.
ALTER TYPE "EmailType" ADD VALUE IF NOT EXISTS 'TUTOR_WARNING';
