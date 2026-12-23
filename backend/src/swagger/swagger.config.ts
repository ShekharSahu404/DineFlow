import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: "3.0.0",

        info: {
            title: "Restaurant SaaS API",
            version: "1.0.0",
            description: "API documentation for Restaurant Management SaaS",
        },

        servers: [
            {
                url: "http://localhost:5000/api/v1",
                description: "Development server",
            },
        ],

        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                },
            },
        },
    },

    // Files containing Swagger comments
    apis: ["./src/modules/**/*.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);