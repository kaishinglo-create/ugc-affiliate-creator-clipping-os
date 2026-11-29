import { isAbsolute } from 'node:path';

const connectors = Object.freeze({
  api_anything: Object.freeze({
    id:'api_anything', department:'api_integration', transport:'stdio',
    tools:Object.freeze(['youtube_search']), readOnly:true, dailyLimit:10,
    envKey:'DISCOVERY_MCP_SERVER',
  }),
});

/** Only server-side registered capabilities; no agent-supplied executable or arguments. */
export function resolveMcpCapability(connectorId:string,tool:string,env:NodeJS.ProcessEnv=process.env){
  if(!Object.hasOwn(connectors,connectorId))throw new Error('MCP_CONNECTOR_NOT_ALLOWED');
  const connector=connectors[connectorId as keyof typeof connectors];
  if(!connector.tools.some(name=>name===tool))throw new Error('MCP_TOOL_NOT_ALLOWED');
  const path=env[connector.envKey]??'';
  if(!isAbsolute(path)||path.includes('\0'))throw new Error('MCP_CONNECTOR_NOT_CONFIGURED');
  return {connectorId:connector.id,command:process.execPath,args:[path],tool,readOnly:connector.readOnly};
}

/** Configuration metadata only, never a claim of live connectivity. */
export function listMcpConnectorMetadata(env:NodeJS.ProcessEnv=process.env){
  return Object.values(connectors).map(c=>({
    id:c.id,department:c.department,transport:c.transport,tools:[...c.tools],
    readOnly:c.readOnly,dailyLimit:c.dailyLimit,
    configured:isAbsolute(env[c.envKey]??'') && !(env[c.envKey]??'').includes('\0'),
    connectivity:'UNVERIFIED' as const,
  }));
}

/** Existing discovery deployments remain enabled unless explicitly disabled. Malformed stored policy denies. */
export function mcpDiscoveryPolicyEnabled(row: {value:unknown}|null|undefined):boolean{
  return row == null || (typeof row.value === 'object' && row.value !== null && (row.value as {enabled?:unknown}).enabled === true);
}
export const MCP_DISCOVERY_POLICY_KEY='mcp.api_anything.enabled';
