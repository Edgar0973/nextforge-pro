import "server-only";

export {
  BREVO_TRANSACTIONAL_EMAIL_URL,
  brevoCredentials,
  createBrevoMemorySink,
  developmentBrevoEmails,
  sendTransactionalEmail,
  sendTransactionalSms,
  setBrevoEmailSinkForTests,
  type EmailSink,
  type TransactionalEmail,
  type TransactionalEmailResult,
} from "@/lib/communications/brevo-core";
