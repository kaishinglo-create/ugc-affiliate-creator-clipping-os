import {it,expect} from 'vitest';
import {mcpNetworkNamespaceArgs} from '../src/mcp-filesystem-sandbox.js';
it('requires a network namespace for offline execution',()=>{
 expect(mcpNetworkNamespaceArgs('offline','required')).toEqual(['--unshare-net']);
 expect(()=>mcpNetworkNamespaceArgs('offline','off')).toThrow('MCP_NETWORK_POLICY_UNAVAILABLE');
 expect(()=>mcpNetworkNamespaceArgs('allowlist','required')).toThrow('MCP_NETWORK_POLICY_UNAVAILABLE');
 expect(mcpNetworkNamespaceArgs('shared','required')).toEqual([]);
});
