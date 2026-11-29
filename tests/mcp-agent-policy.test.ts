import {it,expect,vi} from 'vitest';
import {agentMayUseDiscoveryMcp,discoveryJobPrincipalAllowed,DISCOVERY_MCP_CAPABILITY} from '../src/mcp-agent-policy.js';
it('requires explicit enabled agent capability',()=>{
 expect(agentMayUseDiscoveryMcp({enabled:true,capabilities:[DISCOVERY_MCP_CAPABILITY]})).toBe(true);
 for(const agent of [null,{enabled:false,capabilities:[DISCOVERY_MCP_CAPABILITY]},{enabled:true,capabilities:['*']},{enabled:true,capabilities:{[DISCOVERY_MCP_CAPABILITY]:true}}])expect(agentMayUseDiscoveryMcp(agent)).toBe(false);
});
it('uses persisted workspace scoped principal and rejects missing agent',async()=>{
 const tx={job:{findFirst:vi.fn().mockResolvedValue({agentTaskId:'task'})},agentTask:{findFirst:vi.fn().mockResolvedValue({agentId:'agent'})},agentDefinition:{findFirst:vi.fn().mockResolvedValue(null)}};
 expect(await discoveryJobPrincipalAllowed(tx,'ws','job')).toBe(false);
 expect(tx.agentDefinition.findFirst).toHaveBeenCalledWith({where:{id:'agent',workspaceId:'ws'},select:{enabled:true,capabilities:true}});
 tx.agentDefinition.findFirst.mockResolvedValue({enabled:true,capabilities:[DISCOVERY_MCP_CAPABILITY]});
 expect(await discoveryJobPrincipalAllowed(tx,'ws','job')).toBe(true);
 tx.job.findFirst.mockResolvedValue({agentTaskId:null});
 expect(await discoveryJobPrincipalAllowed(tx,'ws','job')).toBe(true);
 tx.job.findFirst.mockResolvedValue(null);
 expect(await discoveryJobPrincipalAllowed(tx,'ws','job')).toBe(false);
});
