const { Router } = require('express');
const validate = require('../middleware/validate');
const { authenticate, canWrite, adminOnly } = require('../middleware/auth');
const { logUpload } = require('../middleware/upload');
const s = require('../validators/schemas');
const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const services = require('../controllers/serviceController');
const configs = require('../controllers/configController');
const logs = require('../controllers/logController');
const incidents = require('../controllers/incidentController');
const dash = require('../controllers/dashboardController');
const demo = require('../controllers/demoController');

const router = Router();
const id = validate(s.idParam, 'params');

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'opspilot-api' }));

router.post('/auth/register', validate(s.register), auth.register);
router.post('/auth/login', validate(s.login), auth.login);
router.get('/demo/samples/:file', demo.download);

router.use(authenticate);
router.get('/auth/me', auth.me);

router.get('/users', adminOnly, users.listUsers);
router.get('/users/assignable', users.listAssignable);
router.patch('/users/:id/role', adminOnly, id, validate(s.updateRole), users.updateRole);

router.get('/dashboard', dash.dashboard);
router.get('/activity', dash.activityFeed);
router.get('/insights', dash.insights);

router.get('/services', services.listServices);
router.post('/services', canWrite, validate(s.serviceCreate), services.createService);
router.get('/services/:id', id, services.getService);
router.patch('/services/:id', canWrite, id, validate(s.serviceUpdate), services.updateService);
router.delete('/services/:id', canWrite, id, services.deleteService);
router.post('/services/:id/deployments', canWrite, id, validate(s.deploymentCreate), services.addDeployment);

router.get('/configs', configs.list);
router.post('/configs/compare', canWrite, validate(s.configCompare), configs.compare);
router.get('/configs/:id', id, configs.get);
router.delete('/configs/:id', canWrite, id, configs.remove);

router.get('/logs', logs.list);
router.post('/logs', canWrite, logUpload, logs.upload);
router.get('/logs/:id', id, logs.get);
router.delete('/logs/:id', canWrite, id, logs.remove);

router.get('/incidents', incidents.list);
router.post('/incidents', canWrite, validate(s.incidentCreate), incidents.create);
router.get('/incidents/:id', id, incidents.get);
router.patch('/incidents/:id', canWrite, id, validate(s.incidentUpdate), incidents.update);
router.post('/incidents/:id/notes', canWrite, id, validate(s.incidentNote), incidents.addNote);
router.post('/incidents/:id/resolve', canWrite, id, validate(s.incidentResolve), incidents.resolve);
router.get('/incidents/:id/report', id, incidents.report);
router.post('/incidents/:id/ai-summary', canWrite, id, incidents.aiSummary);

router.get('/demo/samples', demo.samples);
router.post('/demo/reset', adminOnly, demo.reset);

module.exports = router;
