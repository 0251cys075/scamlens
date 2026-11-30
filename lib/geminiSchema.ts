/**
 * Gemini AI Analysis Schema
 * 
 * Defines the expected JSON structure for scam analysis responses.
 * All fields are required unless marked optional.
 */
export const geminiSchema = {
  type: "object" as const,
  properties: {
    is_message: {
      type: "boolean" as const,
    } as const,
    image_type: {
      type: "string" as const,
      enum: [
        "chat_screenshot",
        "video_call_screenshot",
        "sms",
        "email",
        "social_dm",
        "payment_request",
        "job_offer",
        "other_message",
        "not_a_message",
      ],
    } as const,
    confidence: {
      type: "number" as const,
      minimum: 0,
      maximum: 1,
    } as const,
    visible_text_found: {
      type: "boolean" as const,
    } as const,
    scam_kind: {
      type: "string" as const,
      enum: [
        "phishing",
        "fake_job",
        "payment_fraud",
        "impersonation",
        "video_call_scam",
        "delivery_scam",
        "investment",
        "other",
      ],
    } as const,
    kill_chain_stage: {
      type: "string" as const,
      enum: [
        "1_hook",
        "2_trust",
        "3_urgency",
        "4_isolation",
        "5_payment",
      ],
    } as const,
    entities: {
      type: "object" as const,
      properties: {
        urls: {
          type: "array" as const,
          items: { type: "string" as const },
          uniqueItems: true,
        } as const,
        phone_numbers: {
          type: "array" as const,
          items: { type: "string" as const },
          uniqueItems: true,
        } as const,
        payment_handles: {
          type: "array" as const,
          items: { type: "string" as const },
          uniqueItems: true,
        } as const,
        social_handles: {
          type: "array" as const,
          items: { type: "string" as const },
          uniqueItems: true,
        } as const,
        claimed_brand: {
          type: "string" as const,
        } as const,
        payment_requested: {
          type: "boolean" as const,
        } as const,
        amount: {
          type: ["number", "null"] as const,
        } as const,
        currency: {
          type: "string" as const,
        } as const,
        sender_email: {
          type: "string" as const,
        } as const,
      } as const,
      additionalProperties: false,
    } as const,
    tactics: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          type: {
            type: "string" as const,
          } as const,
          quote: {
            type: "string" as const,
          } as const,
          reason: {
            type: "string" as const,
          } as const,
        } as const,
        additionalProperties: false,
      } as const,
      uniqueItems: true,
    } as const,
    next_step_prediction: {
      type: "string" as const,
    } as const,
    next_message_preview: {
      type: "string" as const,
      description: "Placeholders only - do not contain real personal information",
    } as const,
    verification_question: {
      type: ["string", "null"] as const,
      description: "Impersonation only - placeholder format only",
    } as const,
  } as const,
  additionalProperties: false,
} as const;