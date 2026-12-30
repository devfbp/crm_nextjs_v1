import prisma from '../../../../lib/prisma';
import { requireInternal } from "../session";

export async function POST(request) {
  const denied = requireInternal(request);
  if (denied) return denied;
  try {
    const req = await request.json();
    const lead = req.lead;
    var myHeaders = new Headers();
    myHeaders.append("Content-Type", "application/json");
    myHeaders.append("authkey", process.env.WHATSAPP_API_KEY);
    const url = "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/";
    var list_of_phone_numbers = ["919944893484"];
    var body_rmname = "Test";
    var body_customername = "Lead";
    var body_mobile = "N/A";
    var body_project = "N/A";
    if (lead.rm_user_id) {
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
      body_customername = lead.customer_name;
    }
    var raw = JSON.stringify({
      "integrated_number": "15550673779",
      "content_type": "template",
      "payload": {
        "messaging_product": "whatsapp",
        "type": "template",
        "template": {
          "name": "fbpw2",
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
                "body_rmname": {
                  "type": "text",
                  "value": body_rmname,
                  "parameter_name": "rmname"
                },
                "body_customername": {
                  "type": "text",
                  "value": body_customername,
                  "parameter_name": "customername"
                },
                "body_mobile": {
                  "type": "text",
                  "value": body_mobile,
                  "parameter_name": "mobile"
                },
                "body_project": {
                  "type": "text",
                  "value": body_project,
                  "parameter_name": "project"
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