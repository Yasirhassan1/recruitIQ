import { Box } from "@mui/material";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";

async function get() {
	const response = await fetch("http://127.0.0.1:8000/users");

	if (!response.ok) {
		throw new Error("Failed to fetch data");
	}

	return response.json();
}

interface User {
	name: string;
	age: number;
	email: string;
}

function App() {
	const [data, setData] = useState<{ users: User[] } | null>(null);

	useEffect(() => {
		get()
			.then((result) => setData(result))
			.catch((error) => console.error(error));
	}, []);

	async function submitForm(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const name = formData.get("name") as string;
		const age = formData.get("age") as string;
		const email = formData.get("email") as string;

		const userData = {
			name: name,
			age: parseInt(age),
			email: email,
		};
		const result = await fetch("http://127.0.0.1:8000/submit-form", {
			method: "POST",
			body: JSON.stringify(userData),
			headers: {
				"Content-Type": "application/json",
			},
		});
		const resultData = await result.json();
		console.log(resultData);
		setData(resultData);
	}

	return (
		<Box>
			<Typography variant="h4" gutterBottom>
				Users List
			</Typography>
			<form onSubmit={submitForm} method="POST">
				<input id="name" name="name" type="text" placeholder="Name" />
				<input id="age" name="age" type="text" placeholder="Age" />
				<input id="email" name="email" type="text" placeholder="Email" />
				<button type="submit">Submit</button>
			</form>
			{data ? (
				<Box
					sx={{
						display: "flex",
						gap: 3,
					}}
				>
					{data.users.map((user) => (
						<Box
							sx={{
								backgroundColor: "#822020",
								padding: "10px",
								marginBottom: "10px",
								borderRadius: "5px",
								boxShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
								width: "fit-content",
							}}
							key={user.name}
						>
							<Typography variant="body1">{user.name}</Typography>
							<Typography variant="body2">{user.age}</Typography>
							<Typography variant="body2">{user.email}</Typography>
						</Box>
					))}
				</Box>
			) : (
				<p>Loading...</p>
			)}
		</Box>
	);
}

export default App;
