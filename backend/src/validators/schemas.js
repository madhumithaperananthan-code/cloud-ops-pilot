const { z } = require('zod');
const C = require('../config/constants');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const nullableId = objectId.nullable().optional();
const atLeastOne = (o) => Object.values(o).some((v) => v !== undefined);

const register = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128)
    .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number'),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

const updateRole = z.object({ role: z.enum(C.ROLES) });

const serviceFields = {
  name: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,48}$/, 'Name: 2-49 lowercase letters, numbers or dashes'),
  environment: z.enum(C.ENVIRONMENTS),
  owner: z.string().trim().min(2, 'Owner must be at least 2 characters').max(60),
  status: z.enum(C.SERVICE_STATUSES).default('healthy'),
  version: z.string().trim().min(1, 'Version is required').max(30),
  tier: z.enum(C.SERVICE_TIERS).default('tier-2'),
  description: z.string().trim().max(300).default(''),
  dependencies: z.array(objectId).max(20).default([]),
};

const serviceCreate = z.object({ ...serviceFields, usedBy: z.array(objectId).max(20).default([]) });
const serviceUpdate = z.object(serviceFields).partial().refine(atLeastOne, 'Provide at least one field to update');

const deploymentCreate = z.object({
  version: z.string().trim().min(1, 'Version is required').max(30),
  status: z.enum(C.DEPLOYMENT_STATUSES).default('success'),
  notes: z.string().trim().max(300).default(''),
});

const configCompare = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  serviceId: nullableId,
  format: z.enum(C.CONFIG_FORMATS).default('auto'),
  expected: z.string().min(1, 'Expected configuration is required').max(100000),
  actual: z.string().min(1, 'Actual configuration is required').max(100000),
});

const logGroupRef = z.object({ logUploadId: objectId, fingerprint: z.string().min(1).max(500) });

const incidentCreate = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
  description: z.string().trim().max(2000).default(''),
  severity: z.enum(C.SEVERITIES),
  serviceId: nullableId,
  assigneeId: nullableId,
  linkedConfigIds: z.array(objectId).max(10).default([]),
  linkedLogGroups: z.array(logGroupRef).max(20).default([]),
});

const incidentUpdate = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().max(2000),
  severity: z.enum(C.SEVERITIES),
  status: z.enum(['open', 'investigating']),
  serviceId: objectId.nullable(),
  assigneeId: objectId.nullable(),
  linkedConfigIds: z.array(objectId).max(10),
  linkedLogGroups: z.array(logGroupRef).max(20),
}).partial().refine(atLeastOne, 'Provide at least one field to update');

const incidentNote = z.object({ message: z.string().trim().min(2, 'Note must be at least 2 characters').max(1000) });

const incidentResolve = z.object({
  rootCause: z.string().trim().min(5, 'Describe the root cause (min 5 characters)').max(1000),
  fix: z.string().trim().min(5, 'Describe the fix (min 5 characters)').max(1000),
  preventiveActions: z.array(z.string().trim().min(3).max(300)).max(10).default([]),
});

const idParam = z.object({ id: objectId });

module.exports = {
  register, login, updateRole, serviceCreate, serviceUpdate, deploymentCreate, configCompare,
  incidentCreate, incidentUpdate, incidentNote, incidentResolve, idParam,
};
