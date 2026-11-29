import 'dotenv/config';
import {describe,it,expect} from 'vitest';
import {buildServer} from '../src/index.js';
import {prisma,withWorkspaceTransaction} from '../lib/db.js';

describe('MCP management API',()=>{
 it('authenticates, isolates workspace policies, validates inputs and audits changes',async()=>{
  const app=await buildServer();
  const ids:string[]=[];
  const headers:any[]=[];
  const url='/api/mcp/connectors';
  const toggle=url+'/api_anything/enabled';
  try{
   for(const suffix of ['a','b']){
    const slug='mcp-policy-'+Date.now()+'-'+suffix;
    const signup=await app.inject({method:'POST',url:'/api/auth/signup',payload:{email:slug+'@example.com',password:'password1234',workspaceName:slug,workspaceSlug:slug}});
    expect(signup.statusCode).toBeLessThan(300);
    ids.push(signup.json().workspace.id);
    const login=await app.inject({method:'POST',url:'/api/auth/login',payload:{email:slug+'@example.com',password:'password1234'}});
    headers.push({cookie:login.headers['set-cookie'],'x-workspace-id':ids[ids.length-1]});
   }
   expect((await app.inject({method:'GET',url})).statusCode).toBe(401);
   expect((await app.inject({method:'PATCH',url:toggle,payload:{enabled:false}})).statusCode).toBe(401);
   expect((await app.inject({method:'PATCH',url:toggle,headers:headers[0],payload:{enabled:'false'}})).statusCode).toBe(400);
   expect((await app.inject({method:'PATCH',url:toggle,headers:headers[0],payload:{enabled:false,command:'arbitrary'}})).statusCode).toBe(400);
   expect((await app.inject({method:'PATCH',url:url+'/unknown/enabled',headers:headers[0],payload:{enabled:false}})).statusCode).toBe(404);
   expect((await app.inject({method:'PATCH',url:toggle,headers:headers[0],payload:{enabled:false}})).statusCode).toBe(200);
   for(const [index,enabled] of [[0,false],[1,true]] as const){
    const res=await app.inject({method:'GET',url,headers:headers[index]});
    expect(res.statusCode).toBe(200);
    expect(res.json().connectors[0]).toMatchObject({id:'api_anything',enabled,connectivity:'UNVERIFIED'});
    expect(res.json().connectors[0]).not.toHaveProperty('command');
    expect(res.json().connectors[0]).not.toHaveProperty('args');
   }
   const events=await withWorkspaceTransaction<{data:unknown}[]>(ids[0],tx=>tx.auditEvent.findMany({where:{workspaceId:ids[0],type:'mcp_connector_policy_changed'}}));
   expect(events).toHaveLength(1);
   expect(events[0].data).toMatchObject({connectorId:'api_anything',enabled:false});
   expect((await app.inject({method:'PATCH',url:toggle,headers:headers[0],payload:{enabled:true}})).statusCode).toBe(200);
   expect((await app.inject({method:'GET',url,headers:headers[0]})).json().connectors[0].enabled).toBe(true);
  }finally{
   for(const id of ids)await prisma.workspace.deleteMany({where:{id}});
   await app.close();
   await prisma.$disconnect();
  }
 });
});
