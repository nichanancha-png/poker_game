import os from 'os';
export const runtime='nodejs';
export async function GET(){const interfaces=os.networkInterfaces();const addresses=Object.values(interfaces).flat().filter((item:any)=>!!item&&!item.internal&&item.family==='IPv4').map((item:any)=>item.address);return Response.json({addresses})}
