import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  AssetManifestSchema,
  CompositionSchema,
  CONTRACT_VERSION,
  QualityReportSchema,
  RenderErrorSchema,
  RenderEvidenceSchema,
  RenderRequestSchema,
  RenderResultSchema,
  ResourceBudgetSchema,
  RuntimeManifestSchema,
  SceneSchema,
  SkillManifestSchema,
  TimelineSchema,
} from '../src/render-pipeline-contracts.js';

const contracts = [
  ['AssetManifest', AssetManifestSchema],
  ['Composition', CompositionSchema],
  ['QualityReport', QualityReportSchema],
  ['RenderError', RenderErrorSchema],
  ['RenderEvidence', RenderEvidenceSchema],
  ['RenderRequest', RenderRequestSchema],
  ['RenderResult', RenderResultSchema],
  ['ResourceBudget', ResourceBudgetSchema],
  ['RuntimeManifest', RuntimeManifestSchema],
  ['Scene', SceneSchema],
  ['SkillManifest', SkillManifestSchema],
  ['Timeline', TimelineSchema],
] as const;

const outputDirectory = new URL('../contracts/hyperframes/v1/', import.meta.url);
await mkdir(fileURLToPath(outputDirectory), { recursive: true });

for (const [name, contract] of contracts) {
  const schema = z.toJSONSchema(contract);
  const document = {
    $id: `urn:ugc-os:hyperframes:${CONTRACT_VERSION}:${name}`,
    ...schema,
  };
  await writeFile(
    new URL(`${name}.schema.json`, outputDirectory),
    `${JSON.stringify(document, null, 2)}\n`,
  );
}

const index = {
  version: CONTRACT_VERSION,
  jsonSchemaDraft: '2020-12',
  contracts: contracts.map(([name]) => `${name}.schema.json`),
};
await writeFile(
  new URL('index.json', outputDirectory),
  `${JSON.stringify(index, null, 2)}\n`,
);
