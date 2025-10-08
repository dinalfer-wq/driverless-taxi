import { DynamoDBClient, ScanCommand } from "@aws-sdk/client-dynamodb";
const ddb = new DynamoDBClient({});
const TAXIS = process.env.TABLE_TAXIS;

export const handler = async () => {
  const counts = { AVAILABLE:0, ASSIGNED:0, CRASHED:0, NEEDS_CHARGE:0, OTHER:0, total:0 };

  let startKey;
  do {
    const res = await ddb.send(new ScanCommand({ TableName: TAXIS, ExclusiveStartKey: startKey }));
    for (const t of (res.Items || [])) {
      counts.total++;
      const st = t.status?.S || "OTHER";
      if (Object.prototype.hasOwnProperty.call(counts, st)) counts[st]++; else counts.OTHER++;
    }
    startKey = res.LastEvaluatedKey;
  } while (startKey);

  return { statusCode: 200, body: JSON.stringify({ ok: true, counts }) };
};
