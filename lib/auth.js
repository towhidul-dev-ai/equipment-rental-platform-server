

// import "dotenv/config";
// import { betterAuth } from "better-auth";
// import { MongoClient } from "mongodb";
// import { mongodbAdapter } from "@better-auth/mongo-adapter";

// const client = new MongoClient(process.env.DB_URL);
// const db = client.db("rental-platform");

// export const auth = betterAuth({
//   baseURL:
//     process.env.BETTER_AUTH_URL || "http://localhost:5000",

//   trustedOrigins: ["http://localhost:3000"],

//   database: mongodbAdapter(db, {
//     client,
//   }),

//   user: {
//     additionalFields: {
//       role: {
//         type: ["customer", "owner", "admin"],
//         required: false,
//         defaultValue: "customer",
//         input: false,
//       },
//     },
//   },

//   emailAndPassword: {
//     enabled: true,
//   },

//   socialProviders: {},
// });



import "dotenv/config";
import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

const client = new MongoClient(process.env.DB_URL);
const db = client.db("rental-platform");

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:5000",

  trustedOrigins: ["http://localhost:3000"],

  database: mongodbAdapter(db, { client }),

  user: {
    additionalFields: {
      role: {
        type: ["customer", "owner", "admin"],
        required: false,
        defaultValue: "customer",
        input: false,
      },
    },
  },

  emailAndPassword: {
    enabled: true,
  },

   socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }
  },

  plugins: [
    jwt({
      jwt: {
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
  ],
});

