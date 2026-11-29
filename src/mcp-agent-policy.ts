export const DISCOVERY_MCP_CAPABILITY='mcp:api_anything:youtube_search';
export function agentMayUseDiscoveryMcp(agent: {enabled:boolean;capabilities:unknown}|null|undefined):boolean{
 return agent?.enabled===true && Array.isArray(agent.capabilities) && agent.capabilities.includes(DISCOVERY_MCP_CAPABILITY);
}
/** Resolve the principal from the persisted job, never from caller payload. */
export async function discoveryJobPrincipalAllowed(tx:any,workspaceId:string,jobId:string):Promise<boolean>{
 const job=await tx.job.findFirst({where:{id:jobId,workspaceId},select:{agentTaskId:true}});
 if(!job)return false;
 if(job.agentTaskId===null)return true; // Existing operator/scheduler discovery jobs.
 if(!job.agentTaskId)return false;
 const task=await tx.agentTask.findFirst({where:{id:job.agentTaskId,workspaceId},select:{agentId:true}});
 if(!task?.agentId)return false;
 const agent=await tx.agentDefinition.findFirst({where:{id:task.agentId,workspaceId},select:{enabled:true,capabilities:true}});
 return agentMayUseDiscoveryMcp(agent);
}
