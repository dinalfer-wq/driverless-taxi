import { PutItemCommand, UpdateItemCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
const ddb = new DynamoDBClient({});
const EVENTS = process.env.TABLE_EVENTS;
const TAXIS  = process.env.TABLE_TAXIS;

export const handler = async (event) => {
  const body = JSON.parse(event.body || "{}");

  // record event
  const item = {
    vehicleId: { S: String(body.vehicleId) },
    ts:        { N: String(body.ts || Date.now()) },
    event:     { S: "CRASH" },
    lat:       { N: String(body.lat || 0) },
    lon:       { N: String(body.lon || 0) },
    speed:     { N: String(body.speed || 0) },
    battery:   { N: String(body.battery || 0) },
    status:    { S: body.status || "UNKNOWN" }
  };
  await ddb.send(new PutItemCommand({ TableName: EVENTS, Item: item }));

  // mark taxi state
  await ddb.send(new UpdateItemCommand({
    TableName: TAXIS,
    Key: { vehicleId: { S: String(body.vehicleId) } },
    UpdateExpression: "SET #status=:st,#updatedAt=:now",
    ExpressionAttributeNames: { "#status":"status", "#updatedAt":"updatedAt" },
    ExpressionAttributeValues: { ":st": { S: "CRASHED" }, ":now": { N: String(Date.now()) } }
  }));

  return { statusCode: 200, body: JSON.stringify({ ok: true, type: "CRASH" }) };
};
