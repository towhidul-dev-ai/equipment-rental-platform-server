
// import { jwtVerify, createRemoteJWKSet } from "jose";

// const AUTH_URL =
//   process.env.BETTER_AUTH_URL || "http://localhost:5000";

// // Better Auth's JWT plugin exposes its public keys here.
// const JWKS = createRemoteJWKSet(
//   new URL(`${AUTH_URL}/api/auth/jwks`)
// );

// // Verify that the request contains a valid Bearer token.
// export const checkAuthenticateUser = async (req, res, next) => {
//   try {
//     const authorization = req.headers.authorization;

//     if (!authorization || !authorization.startsWith("Bearer ")) {
//       return res.status(401).json({
//         success: false,
//         message: "Unauthorized: No valid Bearer token provided",
//       });
//     }

//     const token = authorization.split(" ")[1];

//     if (!token) {
//       return res.status(401).json({
//         success: false,
//         message: "Unauthorized: Token is missing",
//       });
//     }

//     const { payload } = await jwtVerify(token, JWKS, {
//       issuer: AUTH_URL,
//       audience: AUTH_URL,
//     });

//     // Attach authenticated user information to the request.
//     req.user = {
//       id: payload.id || payload.sub,
//       email: payload.email,
//       role: payload.role,
//     };

//     if (!req.user.id || !req.user.role) {
//       return res.status(401).json({
//         success: false,
//         message: "Invalid token payload",
//       });
//     }

//     next();
//   } catch (error) {
//     console.error("JWT verification failed:", error.message);

//     return res.status(401).json({
//       success: false,
//       message: "Unauthorized: Invalid or expired token",
//     });
//   }
// };

// // Check whether the authenticated user has an allowed role.
// export const verifyRole = (roles) => {
//   const allowedRoles = Array.isArray(roles) ? roles : [roles];

//   return (req, res, next) => {
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         message: "Unauthorized: Please log in first",
//       });
//     }

//     if (!allowedRoles.includes(req.user.role)) {
//       return res.status(403).json({
//         success: false,
//         message: "Forbidden: You do not have permission",
//       });
//     }

//     next();
//   };
// };


import { jwtVerify, createRemoteJWKSet } from "jose";

const AUTH_URL =
  process.env.BETTER_AUTH_URL || "http://localhost:5000";

const JWKS = createRemoteJWKSet(
  new URL(`${AUTH_URL}/api/auth/jwks`)
);

export const checkAuthenticateUser = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: No valid Bearer token provided",
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Token is missing",
      });
    }

    const { payload } = await jwtVerify(token, JWKS, {
      issuer: AUTH_URL,
      audience: AUTH_URL,
    });

    req.user = {
      id: payload.id || payload.sub,
      email: payload.email,
      role: payload.role,
    };

    if (!req.user.id || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: "Invalid token payload",
      });
    }

    next();
  } catch (error) {
    console.error("JWT verification failed:", error.message);

    return res.status(401).json({
      success: false,
      message: "Unauthorized: Invalid or expired token",
    });
  }
};

export const verifyRole = (roles) => {
  const allowedRoles = Array.isArray(roles) ? roles : [roles];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in first",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission",
      });
    }

    next();
  };
};
