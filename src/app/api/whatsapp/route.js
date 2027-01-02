import prisma from '../../../../lib/prisma';
import { requireInternal } from "../session";

export async function POST(request) {
  const denied = requireInternal(request);
  if (denied) return denied;
  if (process.env.WHATSAPP_API_ENABLED !== "0") {
    return Response.json({ success: false, message: "WhatsApp API is disabled." }, { status: 503 });
  }
  try {
    const req = await request.json();
    const lead = req.lead;
    var myHeaders = new Headers();
    myHeaders.append("Content-Type", "application/json");
    myHeaders.append("authkey", process.env.WHATSAPP_API_KEY);
    const url = "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/";
    var list_of_phone_numbers = [process.env.WHATSAPP_API_ADMIN_NUMBER || "919944893484"];
    var body_rmname = "Test";
    var body_message= "Lead";
    var body_mobile = "N/A";
    var body_project = "N/A";
    if (lead.rm_user_id && process.env.WHATSAPP_API_MODE === "1") {
      const rm_user = await prisma.user.findUnique({
        where: { user_id: lead.rm_user_id },
      });
      const phone = (rm_user?.phone_no || "").replace(/\D/g, "");
      const rmname = rm_user?.first_name || "RM";
      if (!phone) {
        return Response.json({ success: false, message: "RM user has no phone number." }, { status: 400 });
      }
      body_rmname = rmname;
      // MSG91 needs the country code
      // list_of_phone_numbers = [phone.length === 10 ? "91" + phone : phone];
    }
    if (lead.customer_name) {
      // body_customername = lead.customer_name;
      body_message = "Customer Name: " + lead.customer_name + ", Lead Number: " + (lead.lead_number || lead.lead_id);
    }
    var raw = JSON.stringify({
      "integrated_number": "15550673779",
      "content_type": "template",
      "payload": {
        "messaging_product": "whatsapp",
        "type": "template",
        "template": {
          "name": "general_lead",
          "language": {
            "code": "en",
            "policy": "deterministic"
          },
          "namespace": "87c82a92_812e_422b_8a19_718219c276ac",
          "to_and_components": [
            {
              "to": [
                ...list_of_phone_numbers
              ],
              "components": {
                "body_var_1": {
                  "type": "text",
                  "value": body_rmname + ",",
                  "parameter_name": "var_1"
                },
                "body_var_2": {
                  "type": "text",
                  "value": body_message,
                  "parameter_name": "var_2"
                }
              }
            }
          ]
        }
      }
    });

    var requestOptions = {
      method: 'POST',
      headers: myHeaders,
      body: raw,
      redirect: 'follow'
    };
    const response = await fetch(url, requestOptions);
    const result = await response.text();
    return Response.json({ success: response.ok, result }, { status: response.ok ? 200 : 502 });
  } catch (error) {
    console.error('Error sending WhatsApp message:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}
export const dynamic = "force-dynamic";