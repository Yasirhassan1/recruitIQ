from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI()
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class User(BaseModel):
    name: str
    age: int
    email: str

users:User = [
    {
        "name": "John Doe",
        "age": 30,
        "email": "em@gmail.com",
       
    },

      {
            "name": "Yasir",
            "age": 30,
            "email": "em@gmail.com",
           
        },
]


@app.get("/users")
def getUsers():
    return {
        "users": users
    }

@app.post("/submit-form")
def submitForm(user: User):
    users.append(user)
    return {
        "message": "Form submitted successfully",
        "users": users
    }