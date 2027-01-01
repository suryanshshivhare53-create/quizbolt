import { defineRailway, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const reports = volume("quizbolt-reports", { sizeMB: 500 });
  const app = service("quizbolt", {
    build: "npm run build",
    start: "npm start",
    replicas: 1,
    healthcheck: "/healthz",
    volumeMounts: { "/data": reports },
    env: {
      NODE_ENV: "production",
      BIND_HOST: "0.0.0.0",
      RESULTS_DIR: "/data/reports"
    }
  });
  return project("quizbolt", {
    resources: [app, reports],
    variables: { ignore: ["RAILWAY_*", "quizbolt/TEACHER_PASSWORD", "quizbolt/FRONTEND_ORIGIN", "quizbolt/OPENAI_API_KEY", "quizbolt/OPENAI_MODEL"] }
  });
});
