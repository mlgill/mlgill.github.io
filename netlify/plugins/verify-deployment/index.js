const { setTimeout: pause } = require("node:timers/promises");
const verifyDeployment = require("../../../scripts/verify-deployment");

module.exports = {
  async onSuccess({ constants, utils }) {
    const { CONTEXT, URL, DEPLOY_URL, COMMIT_REF } = process.env;
    if (!["production", "deploy-preview"].includes(CONTEXT)) return;
    const origin = CONTEXT === "production" ? URL : DEPLOY_URL;
    // A newly published release can take a few requests to reach the public edge.
    for (const delay of [0, 2000, 5000, 10000]) {
      if (delay) await pause(delay);
      try {
        await verifyDeployment(origin, COMMIT_REF, constants.PUBLISH_DIR);
        utils.status.show({ title: "Release verified", summary: "The live pages and CV downloads match the validated build." });
        return;
      } catch (error) {
        console.warn(error.message);
        if (delay === 10000) utils.build.failPlugin("Public release verification failed after publishing", { error });
      }
    }
  },
};
