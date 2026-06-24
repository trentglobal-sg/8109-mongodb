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
            responseMimeType: "application/json",
            responseJsonSchema: schema
        }
    })

    const recipe = JSON.parse(aiResponse.text);
    return recipe;

}

async function generateSearchParameters(searchQuery, availableCuisines, availableTags, availableIngredients) {
    const schema = {
        "type": "object",
        "properties": {
            "name": {
                "type": "string",
                "description": "Recipe name to search for (case-insensitive partial match)",
                "examples": ["chicken soup", "pasta"]
            },
            "cuisine": {
                "type": "string",
                "description": "Cuisine type to search for (case-insensitive partial match on cuisine.name)",
                "examples": ["italian", "mexican", "asian"]
            },
            "tags": {
                "type": "string",
                "description": "Comma-separated list of tags to filter recipes (must match at least one tag exactly)",
                "pattern": "^[^,]+(,[^,]+)*$",
                "examples": ["easy,spicy", "quick,healthy", "gluten-free"]
            },
            "ingredients": {
                "type": "string",
                "description": "Comma-separated list of ingredients to filter recipes (case-insensitive partial match on each ingredient)",
                "pattern": "^[^,]+(,[^,]+)*$",
                "examples": ["chicken,flour,eggs", "tomato,cheese", "ginger,garlic"]
            }
        },
        "additionalProperties": false,
        "minProperties": 1,
    }

    const prompt = `
        You are a natural query converter. Convert the user's query to the following JSON schema.

        Schema: ${JSON.stringify(schema)}

        Use the name of the following tags, cuisines and ingredients
        Available Cuisines: ${availableCuisines}
        Available Tags: ${availableTags}
        Available Ingredients: ${availableIngredients}

        You must include cuisines and tags whenever possible and you must infer the closest match to cuisines and tags as much as possible from the natural language search. For cuisines, it's ok to use a more regional cuisine if a more specific one is not available
        Rules:
         - Use association if possible.
        - If the query mentions a cuisine, infer the cuisine or the closest match from the available cuisines list.
        - If the query mentions an ingredient, infer the ingredient or the closest match from the available ingredients list.
        - If the query mentions a tag, infer the tag or the closest match from the available tags list.
        - Infer cuisines and ingredients from tags
        - Infer tags from cuisines and ingredients
        - only return JSON, no explanation and no code fence
        - as much as possible, generate name, tags, ingredients and cuisines
        - if a regional cuisine is not available, subsitute for a more general one
        - if a general cuisine is not available, subsitute for a more local one

        User Query: ${searchQuery}
    `

    const aiResponse = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
            // force a structured response
            responseMimeType:"application/json",
            responseJsonSchema: schema
        }

    })

    const searchParams = JSON.parse(aiResponse.text);
    return searchParams;

}



// share with other JavaScript files
module.exports = {
    ai, MODEL, generateRecipe, generateSearchParameters
}