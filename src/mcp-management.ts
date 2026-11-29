import {withWorkspaceTransaction} from '../lib/db.js';
import {writeAuditEvent} from '../lib/audit.js';
import {listMcpConnectorMetadata,mcpDiscoveryPolicyEnabled,MCP_DISCOVERY_POLICY_KEY} from './mcp-registry.js';

export async function listWorkspaceMcpConnectors(workspaceId:string){
  return withWorkspaceTransaction(workspaceId,async tx=>{
    const row=await tx.operationalPolicy.findUnique({where:{workspaceId_key:{workspaceId,key:MCP_DISCOVERY_POLICY_KEY}}});
    return listMcpConnectorMetadata().map(c=>({...c,enabled:mcpDiscoveryPolicyEnabled(row)}));
  });
}

export async function setWorkspaceMcpConnectorEnabled(workspaceId:string,actor:string,connectorId:string,enabled:boolean){
  if(connectorId!=='api_anything'||typeof enabled!=='boolean')return false;
  await withWorkspaceTransaction(workspaceId,async tx=>{
    await tx.operationalPolicy.upsert({
      where:{workspaceId_key:{workspaceId,key:MCP_DISCOVERY_POLICY_KEY}},
      create:{workspaceId,key:MCP_DISCOVERY_POLICY_KEY,value:{enabled}},
      update:{value:{enabled}},
    });
    await writeAuditEvent({workspaceId,userId:actor,actor,type:'mcp_connector_policy_changed',data:{connectorId,enabled},tx});
  });
  return true;
}
