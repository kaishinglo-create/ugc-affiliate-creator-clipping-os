/**
 * HyperFrames Local Skills Validation Tests
 * Phase 5 - HF-03
 * 
 * Vitest tests using only Node fs + JSON.parse - no new dependencies.
 * Validates registry, schemas, and all 9 skill manifests.
 */

import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import fs from 'fs'
import path from 'path'

const REPO_ROOT = '/tmp/opencode/hf-prod-engine'
const SKILLS_DIR = path.join(REPO_ROOT, 'skills', 'hyperframes')
const REGISTRY_PATH = path.join(SKILLS_DIR, 'registry.json')
const SCHEMAS_DIR = path.join(SKILLS_DIR, 'schemas')

const SKILL_IDS = [
  'storyboard-scene-planning',
  'video-composition',
  'animation',
  'audio-subtitles',
  'asset-processing',
  'quality-check',
  'render-optimization',
  'error-diagnosis',
  'recovery'
]

type ParsedJson = Record<string, any>

// Helper: safe JSON parse + json.tool validation
function safeParse(filePath: string): { ok: boolean; error: string | null; formatted: string | null; parsed: ParsedJson } {
  const raw = fs.readFileSync(filePath, 'utf-8')
  // python3 -m json.tool equivalent: validate formatting
  let parsed: ParsedJson = {}
  try {
    parsed = JSON.parse(raw) as ParsedJson
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), formatted: null, parsed: {} }
  }
  // Simple formatting check: re-serialize and compare
  const reSerialized = JSON.stringify(parsed, null, 2)
  const formatted = raw === reSerialized ? 'valid-format' : 'non-canonical-format'
  return { ok: true, error: null, formatted, parsed }
}

// Helper: run python3 -m json.tool and capture exit code
function validateWithPython(filePath: string): { exitCode: number; output: string } {
  const { execSync } = require('child_process')
  try {
    const output = execSync(`python3 -m json.tool "${filePath}"`, { encoding: 'utf-8' })
    return { exitCode: 0, output }
  } catch (e) {
    const err = e as { status?: unknown; message?: string }
    return { exitCode: 1, output: err.status !== undefined ? String(err.status) : String(err.message ?? e) }
  }
}

// -------------------------------------------------------
// Registry Tests
// -------------------------------------------------------

describe('HyperFrames Registry', () => {
  let registry: ParsedJson = {}

  beforeEach(() => {
    const result = safeParse(REGISTRY_PATH)
    if (!result.ok) {
      throw new Error(`Registry parse failed: ${result.error}`)
    }
    registry = result.parsed
  })

  it('has correct name', () => {
    expect(registry.name).toBe('hyperframes-local-skills')
  })

  it('has correct version', () => {
    expect(registry.version).toBe('1.0.0')
  })

  it('has correct artifact npm reference', () => {
    expect(registry.artifact.npm).toBe('hyperframes@0.10.46')
  })

  it('has correct tarball SHA256', () => {
    expect(registry.artifact.tarballSha256).toBe('7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77')
  })

  it('has exactly 9 skill IDs', () => {
    expect(registry.skills).toHaveLength(9)
  })

  it('has all 9 expected skill IDs', () => {
    expect(registry.skills).toEqual(expect.arrayContaining(SKILL_IDS))
    expect(registry.skills).toHaveLength(9)
  })

  it('skills list has no duplicates', () => {
    const unique = new Set(registry.skills)
    expect(unique.size).toBe(9)
  })

  it('generatedNote is present and correct', () => {
    expect(registry.generatedNote).toBe('lokal, keine Netzwerk-, Secret- oder Cloud-Rechte')
  })
})

// -------------------------------------------------------
// Schema Tests (python3 -m json.tool validation)
// -------------------------------------------------------

describe('HyperFrames Schemas', () => {
  const schemaFiles = [
    'skill-manifest.schema.json',
    'skill-budget.schema.json',
    'skill-permissions.schema.json'
  ]

  schemaFiles.forEach(fileName => {
    it(`${fileName} validates with python3 -m json.tool`, () => {
      const result = validateWithPython(path.join(SCHEMAS_DIR, fileName))
      expect(result.exitCode).toBe(0)
    })
  })
})

// -------------------------------------------------------
// Manifest Tests for each Skill
// -------------------------------------------------------

describe('Skill Manifests', () => {
  let manifestResults: Record<string, ReturnType<typeof safeParse>> = {}

  beforeEach(() => {
    // Parse all 9 manifests before tests run
    SKILL_IDS.forEach(id => {
      const manifestPath = path.join(SKILLS_DIR, id, 'manifest.json')
      const result = safeParse(manifestPath)
      manifestResults[id] = result
    })
  })

  it('each manifest has all required fields', () => {
    const requiredFields = [
      'id', 'version', 'title', 'description', 'entrypoint',
      'permissions', 'budget', 'inputs', 'outputs', 'engines', 'limitations'
    ]

    SKILL_IDS.forEach(id => {
      const manifest = manifestResults[id].parsed
      const missing = requiredFields.filter(f => !(f in manifest))
      expect(missing).toHaveLength(0)
    })
  })

  it('each manifest has permissions.network === "none"', () => {
    SKILL_IDS.forEach(id => {
      const perms = manifestResults[id].parsed.permissions
      expect(perms.network).toBe('none')
    })
  })

  it('each manifest has secrets === "none"', () => {
    SKILL_IDS.forEach(id => {
      const perms = manifestResults[id].parsed.permissions
      expect(perms.secrets).toBe('none')
    })
  })

  it('each manifest has gsap === "forbidden"', () => {
    SKILL_IDS.forEach(id => {
      const perms = manifestResults[id].parsed.permissions
      expect(perms.gsap).toBe('forbidden')
    })
  })

  it('each budget has all required positive integer fields', () => {
    const budgetFields = ['maxSteps', 'maxWallSeconds', 'maxFilesRead', 'maxFilesWritten', 'maxOutputBytes']

    SKILL_IDS.forEach(id => {
      const budget = manifestResults[id].parsed.budget
      const missing = budgetFields.filter(f => !(f in budget))
      const notPositive = budgetFields.filter(f => typeof budget[f] !== 'number' || budget[f] < 1)
      expect(missing).toHaveLength(0)
      expect(notPositive).toHaveLength(0)
    })
  })

  it('each entrypoint file exists and is not empty', () => {
    SKILL_IDS.forEach(id => {
      const manifest = manifestResults[id].parsed
      const entrypoint = manifest.entrypoint // e.g. "SKILL.md"
      const skillDir = path.join(SKILLS_DIR, id)
      const entrypointPath = path.join(skillDir, entrypoint)
      const exists = fs.existsSync(entrypointPath)
      const notEmpty = exists && fs.readFileSync(entrypointPath, 'utf-8').length > 0
      expect(notEmpty).toBe(true)
    })
  })

  it('each SKILL.md contains a Fail-closed section (String search)', () => {
    SKILL_IDS.forEach(id => {
      const skillDir = path.join(SKILLS_DIR, id)
      const skillMdPath = path.join(skillDir, 'SKILL.md')
      const content = fs.readFileSync(skillMdPath, 'utf-8')
      // Search for fail-closed keyword (case-insensitive)
      const hasFailClosed = /fail.?closed|fail.?close/i.test(content)
      expect(hasFailClosed).toBe(true)
    })
  })

  it('no manifest entries contain http(s)-URL in tools/inputs (Regex scan, exception for $schema)', () => {
    SKILL_IDS.forEach(id => {
      const manifest = manifestResults[id].parsed

      // Scan tools array
      if (manifest.permissions && manifest.permissions.tools) {
        manifest.permissions.tools.forEach((tool: string) => {
          // Expect no "https://" in tool names
          expect(tool).not.toMatch(/https?:\/\//i)
        })
      }

      // Scan inputs array
      if (manifest.inputs) {
        manifest.inputs.forEach((input: unknown) => {
          const inputStr = JSON.stringify(input)
          expect(inputStr).not.toMatch(/https?:\/\//i)
        })
      }

      // Scan outputs array
      if (manifest.outputs) {
        manifest.outputs.forEach((output: unknown) => {
          const outputStr = JSON.stringify(output)
          expect(outputStr).not.toMatch(/https?:\/\//i)
        })
      }
    })
  })

  it('each manifest filesystem.write does not contain standalone "**" without prefix', () => {
    SKILL_IDS.forEach(id => {
      const perms = manifestResults[id].parsed.permissions
      if (perms && perms.filesystem && perms.filesystem.write) {
        const writePatterns = perms.filesystem.write
        writePatterns.forEach((pattern: string) => {
          // Standalone "**" without prefix should not be allowed
          // Pattern like "workspace/**" is ok, bare "**" is not
          const bareStarStar = pattern.trim() === '**'
          expect(bareStarStar).toBe(false)
        })
      }
    })
  })
})

// -------------------------------------------------------
// Full python3 -m json.tool validation suite
// -------------------------------------------------------

describe('Full Python Validation', () => {
  it('python3 -m json.tool validates registry.json', () => {
    const result = validateWithPython(REGISTRY_PATH)
    expect(result.exitCode).toBe(0)
  })

  it('python3 -m json.tool validates skill-manifest.schema.json', () => {
    const result = validateWithPython(path.join(SCHEMAS_DIR, 'skill-manifest.schema.json'))
    expect(result.exitCode).toBe(0)
  })

  it('python3 -m json.tool validates skill-budget.schema.json', () => {
    const result = validateWithPython(path.join(SCHEMAS_DIR, 'skill-budget.schema.json'))
    expect(result.exitCode).toBe(0)
  })

  it('python3 -m json.tool validates skill-permissions.schema.json', () => {
    const result = validateWithPython(path.join(SCHEMAS_DIR, 'skill-permissions.schema.json'))
    expect(result.exitCode).toBe(0)
  })

  it('python3 -m json.tool validates all 9 skill manifests', () => {
    let allPass = true
    SKILL_IDS.forEach(id => {
      const manifestPath = path.join(SKILLS_DIR, id, 'manifest.json')
      const result = validateWithPython(manifestPath)
      if (result.exitCode !== 0) {
        allPass = false
      }
    })
    expect(allPass).toBe(true)
  })
})