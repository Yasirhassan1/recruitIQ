import { createBrowserRouter, RouterProvider } from "react-router";
import { AppProviders } from "./app/AppProviders";
import { createQueryClient } from "./app/queryClient";
import { routes } from "./app/routes";

const router = createBrowserRouter(routes);
const queryClient = createQueryClient();

function App() {
	return (
		<AppProviders queryClient={queryClient}>
			<RouterProvider router={router} />
		</AppProviders>
	);
}

export default App;
