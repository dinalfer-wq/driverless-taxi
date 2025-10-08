import { PutItemCommand, UpdateItemCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
const ddb = new DynamoDBClient({});
const EVENTS = process.env.TABLE_EVENTS;
const TAXIS  = process.env.TABLE_TAXIS;

export const handler = async (event) => {
  const body = JSON.parse(event.body || "{}");
  const evt  = body.event || "TELEMETRY";

  // 1) append event to time-series table
  await ddb.send(new PutItemCommand({
    TableName: EVENTS,
    Item: {
      vehicleId:{S:String(body.vehicleId)}, ts:{N:String(body.ts || Date.now())},
      event:{S:String(evt)},
      lat:{N:String(body.lat || 0)}, lon:{N:String(body.lon || 0)}, speed:{N:String(body.speed || 0)},
      battery:{N:String(body.battery || 0)}, status:{S:String(body.status ?? "UNKNOWN")}
    }
  }));

  // 2) upsert latest taxi state — but only set status if supplied
  const names  = { "#lat":"lat", "#lon":"lon", "#speed":"speed", "#battery":"battery", "#updatedAt":"updatedAt" };
  const values = {
    ":lat":{N:String(body.lat || 0)},
    ":lon":{N:String(body.lon || 0)},
    ":spd":{N:String(body.speed || 0)},
    ":bat":{N:String(body.battery || 0)},
    ":now":{N:String(Date.now())}
  };
  let UpdateExpression = "SET #lat=:lat,#lon=:lon,#speed=:spd,#battery=:bat,#updatedAt=:now";

  if (body.status !== undefined && body.status !== null) {
    names["#status"] = "status";
    values[":st"] = { S:String(body.status) };
    UpdateExpression += ", #status=:st";
  }

  await ddb.send(new UpdateItemCommand({
    TableName: TAXIS,
    Key: { vehicleId: { S: String(body.vehicleId) } },
    UpdateExpression,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values
  }));

  return { statusCode: 200, body: JSON.stringify({ ok: true, type: evt }) };
};
