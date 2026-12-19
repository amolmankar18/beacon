const Service = require('../models/Service');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { ApiError } = require('../middleware/error');
const Incident = require('../models/Incident');

// Turns ["userA","userB"] into [{level:1,user:"userA"},{level:2,user:"userB"}]
const buildPolicy = async (ids) => {
  const unique = new Set(ids.map(String));
  if (unique.size !== ids.length) {
    throw new ApiError(400, 'The same engineer cannot appear twice in a policy');
  }
  const count = await User.countDocuments({ _id: { $in: [...unique] } });
  if (count !== unique.size) {
    throw new ApiError(400, 'One or more users in the escalation policy do not exist');
  }
  return ids.map((user, i) => ({ level: i + 1, user }));
};

const populatePolicy = (query) => query.populate('escalationPolicy.user', 'name email');

exports.list = asyncHandler(async (req, res) => {
  const services = await populatePolicy(Service.find().sort('name'));
  res.json({ success: true, count: services.length, services });
});

exports.getOne = asyncHandler(async (req, res) => {
  const service = await populatePolicy(Service.findById(req.params.id));
  if (!service) throw new ApiError(404, 'Service not found');
  res.json({ success: true, service });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, description, ackTimeoutSec, escalationPolicy } = req.body;
  const service = await Service.create({
    name,
    description,
    ackTimeoutSec,
    escalationPolicy: await buildPolicy(escalationPolicy),
    createdBy: req.user._id,
  });
  const populated = await populatePolicy(Service.findById(service._id));
  res.status(201).json({ success: true, service: populated });
});

exports.update = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, 'Service not found');

  const { name, description, ackTimeoutSec, escalationPolicy } = req.body;
  const updatedPolicy = await buildPolicy(escalationPolicy);
  const policyChanged =
    service.escalationPolicy.length !== updatedPolicy.length ||
    service.escalationPolicy.some(
      (entry, index) =>
        entry.level !== updatedPolicy[index].level ||
        String(entry.user) !== String(updatedPolicy[index].user)
    );
  if (policyChanged && (await Incident.exists({ service: service._id, isOpen: true }))) {
    throw new ApiError(409, 'Cannot change escalation policy while the service has open incidents');
  }

  service.name = name;
  service.description = description ?? service.description;
  service.ackTimeoutSec = ackTimeoutSec ?? service.ackTimeoutSec;
  service.escalationPolicy = updatedPolicy;
  await service.save();

  const populated = await populatePolicy(Service.findById(service._id));
  res.json({ success: true, service: populated });
});

exports.remove = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, 'Service not found');
  if (!service) throw new ApiError(404, 'Service not found');
    const open = await Incident.exists({ service: service._id, isOpen: true });
  if (open) throw new ApiError(409, 'Cannot delete a service with open incidents');
  await service.deleteOne();
  res.json({ success: true, message: 'Service deleted' });
});
