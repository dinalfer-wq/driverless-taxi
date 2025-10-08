import { DynamoDBClient, ScanCommand, UpdateItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
const ddb = new DynamoDBClient({});
const TAXIS = process.env.TABLE_TAXIS;
const RIDES = process.env.TABLE_RIDES;

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = d => (Math.PI/180)*d;
  const dLat = toRad(lat2-lat1);
  const dLon = toRad(lon2-lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const handler = async (event) => {
  const body = JSON.parse(event.body || "{}");
  const { pickup, dest } = body; // {lat,lon} each
  if (!pickup || typeof pickup.lat!=="number" || typeof pickup.lon!=="number") {
    return { statusCode: 400, body: JSON.stringify({ ok:false, error: "pickup {lat,lon} required" }) };
  }

  // 1) Scan taxis and find nearest AVAILABLE with sensible battery
  const taxis = [];
  let startKey;
  do {
    const res = await ddb.send(new ScanCommand({
      TableName: TAXIS,
      ExclusiveStartKey: startKey
    }));
    taxis.push(...(res.Items || []));
    startKey = res.LastEvaluatedKey;
  } while (startKey);

  const candidates = taxis
    .map(t => ({
      vehicleId: t.vehicleId.S,
      lat: Number(t.lat?.N ?? 0),
      lon: Number(t.lon?.N ?? 0),
      battery: Number(t.battery?.N ?? 0),
      status: t.status?.S || "UNKNOWN"
    }))
    .filter(t => t.status === "AVAILABLE" && t.battery >= 20);

  if (candidates.length === 0) {
    return { statusCode: 409, body: JSON.stringify({ ok:false, error:"no taxis available" }) };
  }

  candidates.forEach(c => c.distanceKm = haversineKm(pickup.lat, pickup.lon, c.lat, c.lon));
  candidates.sort((a,b) => a.distanceKm - b.distanceKm);
  const chosen = candidates[0];

  // 2) Atomically mark chosen taxi ASSIGNED (only if it is still AVAILABLE)
  await ddb.send(new UpdateItemCommand({
    TableName: TAXIS,
    Key: { vehicleId: { S: chosen.vehicleId } },
    UpdateExpression: "SET #status=:assigned, #updatedAt=:now",
    ConditionExpression: "#status = :available",
    ExpressionAttributeNames: { "#status":"status", "#updatedAt":"updatedAt" },
    ExpressionAttributeValues: {
      ":assigned": { S: "ASSIGNED" },
      ":available":{ S: "AVAILABLE" },
      ":now":      { N: String(Date.now()) }
    }
  }));

  // 3) Create a ride record
  const rideId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const rideItem = {
    rideId:    { S: rideId },
    vehicleId: { S: chosen.vehicleId },
    createdAt: { N: String(Date.now()) },
    status:    { S: "ASSIGNED" },
    pickupLat: { N: String(pickup.lat) },
    pickupLon: { N: String(pickup.lon) },
    ...(dest ? { destLat: { N:String(dest.lat) }, destLon: { N:String(dest.lon) } } : {})
  };
  await ddb.send(new PutItemCommand({ TableName: RIDES, Item: rideItem }));

  return {
    statusCode: 200,
    body: JSON.stringify({
      ok: true,
      rideId,
      vehicleId: chosen.vehicleId,
      distanceKm: Number(chosen.distanceKm.toFixed(3))
    })
  };
};
