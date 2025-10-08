import { DynamoDBClient, ScanCommand } from "@aws-sdk/client-dynamodb";
const ddb = new DynamoDBClient({});
const TAXIS = process.env.TABLE_TAXIS;

export const handler = async (event) => {
  try {
    const body = event?.body ? JSON.parse(event.body) : {};
    const statusFilter = (body.status || "ALL").toUpperCase();
    const minBattery = Number(body.minBattery ?? 0);
    const limit = Math.min(Number(body.limit ?? 200), 500);

    const items = [];
    let startKey;
    do {
      const res = await ddb.send(new ScanCommand({
        TableName: TAXIS,
        ExclusiveStartKey: startKey,
        ProjectionExpression: "vehicleId, #s, battery, lat, lon, updatedAt",
        ExpressionAttributeNames: { "#s": "status" }
      }));
      for (const t of (res.Items || [])) {
        const row = {
          vehicleId: t.vehicleId?.S,
          status:    t.status?.S || "UNKNOWN",
          battery:   Number(t.battery?.N ?? 0),
          lat:       Number(t.lat?.N ?? 0),
          lon:       Number(t.lon?.N ?? 0),
          updatedAt: Number(t.updatedAt?.N ?? 0)
        };
        if (statusFilter !== "ALL" && row.status !== statusFilter) continue;
        if (row.battery < minBattery) continue;
        items.push(row);
      }
      startKey = res.LastEvaluatedKey;
    } while (startKey && items.length < limit);

    items.sort((a, b) => b.updatedAt - a.updatedAt);
    const trimmed = items.slice(0, limit);

    return { statusCode: 200, body: JSON.stringify({ ok: true, items: trimmed }) };
  } catch (e) {
    console.error(e);
    return { statusCode: 200, body: JSON.stringify({ ok: false, error: String(e.message || e) }) };
  }
};
