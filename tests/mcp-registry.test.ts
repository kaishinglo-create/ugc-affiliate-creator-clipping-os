import {describe,it,expect} from 'vitest';
import {resolveMcpCapability,listMcpConnectorMetadata,mcpDiscoveryPolicyEnabled} from '../src/mcp-registry.js';
describe('MCP connector registry',()=>{
  it('only resolves registered read-only capability',()=>{
    const env={DISCOVERY_MCP_SERVER:'/opt/pilot/server.mjs'};
    expect(resolveMcpCapability('api_anything','youtube_search',env)).toMatchObject({command:process.execPath,args:['/opt/pilot/server.mjs'],readOnly:true});
    expect(()=>resolveMcpCapability('api_anything','publish',env)).toThrow('MCP_TOOL_NOT_ALLOWED');
    expect(()=>resolveMcpCapability('__proto__','youtube_search',env)).toThrow('MCP_CONNECTOR_NOT_ALLOWED');
    expect(()=>resolveMcpCapability('api_anything','youtube_search',{DISCOVERY_MCP_SERVER:'relative.mjs'})).toThrow('MCP_CONNECTOR_NOT_CONFIGURED');
  });
  it('does not expose paths or claim connectivity',()=>{
    const result=listMcpConnectorMetadata({DISCOVERY_MCP_SERVER:'/private/server.mjs'});
    expect(result[0]).toMatchObject({configured:true,connectivity:'UNVERIFIED',dailyLimit:10});
    expect(JSON.stringify(result)).not.toContain('/private/');
    expect(listMcpConnectorMetadata({})[0].configured).toBe(false);
  });
});

it('denies explicit disable and malformed stored policies',()=>{
 expect(mcpDiscoveryPolicyEnabled(null)).toBe(true);
 expect(mcpDiscoveryPolicyEnabled({value:{enabled:true}})).toBe(true);
 for(const value of [null,{}, {enabled:false},{enabled:'true'},true]) expect(mcpDiscoveryPolicyEnabled({value})).toBe(false);
});
