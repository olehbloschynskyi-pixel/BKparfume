const MAX_BODY_BYTES = 16 * 1024;
const PHONE_PATTERN = /^(\+?38)?0\d{9}$/;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const corsHeaders = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };

    if (request.method === "OPTIONS") {
      if (origin !== env.ALLOWED_ORIGIN) {
        return jsonResponse(
          { success: false, error: "Origin not allowed" },
          403,
          corsHeaders,
        );
      }

      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse(
        { success: false, error: "Method not allowed" },
        405,
        corsHeaders,
      );
    }

    if (origin !== env.ALLOWED_ORIGIN) {
      return jsonResponse(
        { success: false, error: "Origin not allowed" },
        403,
        corsHeaders,
      );
    }

    if (!env.RESEND_API_KEY) {
      return jsonResponse(
        { success: false, error: "Email delivery is not configured yet" },
        503,
        corsHeaders,
      );
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    const rateLimit = await env.ORDER_RATE_LIMIT.limit({ key: clientIp });
    if (!rateLimit.success) {
      return jsonResponse(
        { success: false, error: "Too many order attempts. Try again shortly." },
        429,
        corsHeaders,
      );
    }

    if (
      !/^application\/json(?:\s*;|$)/i.test(
        request.headers.get("Content-Type") || "",
      )
    ) {
      return jsonResponse(
        { success: false, error: "Expected JSON request" },
        415,
        corsHeaders,
      );
    }

    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
      return jsonResponse(
        { success: false, error: "Request is too large" },
        413,
        corsHeaders,
      );
    }

    let order;
    try {
      order = JSON.parse(body);
    } catch {
      return jsonResponse({ success: false, error: "Invalid JSON request" }, 400, corsHeaders);
    }

    const name = cleanText(order.name, 120);
    const phone = cleanText(order.phone, 40).replace(/\s/g, "");
    const message = cleanText(order.message, 12000);

    if (name.length < 2 || !PHONE_PATTERN.test(phone) || !message) {
      return jsonResponse(
        { success: false, error: "Order details are incomplete" },
        400,
        corsHeaders,
      );
    }

    const subject =
      cleanText(order._subject, 120).replace(/[\r\n]/g, " ") ||
      "Нове замовлення";

    try {
      const emailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.ORDER_FROM,
          to: [env.STORE_EMAIL],
          subject,
          text: message,
        }),
      });

      const result = await emailResponse.json();
      if (!emailResponse.ok) {
        console.error("Resend rejected order email", emailResponse.status, result);
        return jsonResponse(
          { success: false, error: "Email service rejected the order" },
          502,
          corsHeaders,
        );
      }

      return jsonResponse(
        { success: true, id: result.id },
        200,
        corsHeaders,
      );
    } catch (error) {
      console.error("Order email delivery failed", error);
      return jsonResponse(
        { success: false, error: "Email service is temporarily unavailable" },
        502,
        corsHeaders,
      );
    }
  },
};

function cleanText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      ...headers,
    },
  });
}
