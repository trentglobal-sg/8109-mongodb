require('dotenv').config();
const { GoogleGenAI } = require("@google/genai");
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'

async function generateRecipe(recipeText, avaliableCuisines, availableTags) {

    const schema = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "type": "object",
        "properties": {
            "name": {
                "type": "string",
                "description": "Name of the recipe"
            },
            "cuisine": {
                "type": "object",
                "properties": {
                    "_id": {
                        "type": "object",
                        "properties": {
                            "$oid": {
                                "type": "string",
                                "pattern": "^[0-9a-fA-F]{24}$",
                                "description": "MongoDB ObjectId as a 24-character hex string"
                            }
                        },
                        "required": ["$oid"],
                        "additionalProperties": false
                    },
                    "name": {
                        "type": "string"
                    }
                },
                "required": ["_id", "name"],
                "additionalProperties": false
            },
            "prepTime": {
                "type": "integer",
                "minimum": 0,
                "description": "Preparation time in minutes"
            },
            "cookTime": {
                "type": "integer",
                "minimum": 0,
                "description": "Cooking time in minutes"
            },
            "servings": {
                "type": "integer",
                "minimum": 1
            },
            "ingredients": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "name": {
                            "type": "string"
                        },
                        "amount": {
                            "type": "number",
                            "minimum": 0
                        },
                        "unit": {
                            "type": "string"
                        }
                    },
                    "required": ["name", "amount", "unit"],
                    "additionalProperties": false
                },
                "minItems": 1
            },
            "instructions": {
                "type": "array",
                "items": {
                    "type": "string"
                },
                "minItems": 1
            },
            "tags": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "_id": {
                            "type": "object",
                            "properties": {
                                "$oid": {
                                    "type": "string",
                                    "pattern": "^[0-9a-fA-F]{24}$",
                                    "description": "MongoDB ObjectId as a 24-character hex string"
                                }
                            },
                            "required": ["$oid"],
                            "additionalProperties": false
                        },
                        "name": {
                            "type": "string"
                        }
                    },
                    "required": ["_id", "name"],
                    "additionalProperties": false
                }
            }
        },
        "required": ["name", "cuisine", "prepTime", "cookTime", "servings", "ingredients", "instructions"],
        "additionalProperties": false
    };

    const prompt = `
        You are a recipe parser. Convert the user's natural recipe text to a JSON object, using the available tags
        and cuisines and ONLY the following tags and cuisines.Make the sure _id matches the available reference cuisines and tags

        Available cuisines: ${JSON.stringify(avaliableCuisines)}
        Availalle tags: ${JSON.stringify(availableTags)}

        Convert the natural text using the following schema:${JSON.stringify(schema)}
        
        Rules:
        - Return only valid JSON, no explanation, no code fences
        - only use the available tags, do not invent new tags
        - only use the available cuisines, do not invent new cuisines

        User's recipe: ${recipeText}
    
    `

    console.log(prompt);

    const aiResponse = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
            // force Gemini to return a JSON structure
            responseMimeType:"application/json",
            responseJsonSchema: schema
        }
    })

    const recipe = JSON.parse(aiResponse.text);
    return recipe;

}

// share with other JavaScript files
module.exports = {
    ai, MODEL, generateRecipe
}