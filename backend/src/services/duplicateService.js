const Incident = require("../models/Incident");

const MAX_DISTANCE_METERS = 200;
const MAX_AGE_HOURS = 48;

// Turn a sentence into a set of useful words.
function getWords(text) {
  const words = String(text).toLowerCase().split(/\W+/);
  return new Set(words.filter((word) => word.length > 2));
}

// 0 = nothing in common, 1 = same words.
function textSimilarity(textA, textB) {
  const wordsA = getWords(textA);
  const wordsB = getWords(textB);
  const sharedCount = [...wordsA].filter((word) => wordsB.has(word)).length;
  const totalCount = new Set([...wordsA, ...wordsB]).size;
  return totalCount === 0 ? 0 : sharedCount / totalCount;
}

// Find incidents that look like the same problem.
// It only SUGGESTS. A human decides. Nothing is merged automatically.
exports.findSimilarIncidents = async ({ coordinates, category, description, ignoreIncidentId }) => {
  const query = {
    category,
    status: { $nin: ["resolved", "rejected"] },
    createdAt: { $gte: new Date(Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000) },
    location: { $near: { $geometry: { type: "Point", coordinates }, $maxDistance: MAX_DISTANCE_METERS } },
  };
  if (ignoreIncidentId) query._id = { $ne: ignoreIncidentId };

  const nearbyIncidents = await Incident.find(query).limit(10).select("title description status createdAt location");

  return nearbyIncidents
    .map((incident) => ({
      incident,
      similarity: Number(textSimilarity(description, incident.description).toFixed(2)),
    }))
    .sort((first, second) => second.similarity - first.similarity);
};
