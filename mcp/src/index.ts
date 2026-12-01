import { env } from "cloudflare:workers";
import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import { handleAccessRequest } from "./access-handler";
import { registrarConsultas } from "./consultas";
import { registrarPlacas } from "./placas";
import { findAdmin } from "./db";
import type { Props } from "./workers-oauth-utils";

const INSTRUCCIONES = `Conector de Granito (somosgranito.com), la plataforma argentina de apoyo directo a atletas y proyectos deportivos.
Respondé siempre en español rioplatense (vos), claro y corto. Los montos están en pesos argentinos.
"Neto" es lo que recibe el atleta: Granito retiene un 7% de cada aporte.
Las herramientas de acción muestran primero una vista previa: nunca confirmes un envío sin que la persona lo pida explícitamente en el chat.
Placas para redes (crear_placa): después de crearla pasá siempre el link de descarga y, si es una historia, el link para el sticker. Si te piden cambios de texto, volvé a crearla con titulo/texto/cta; ofrecé escribir el texto del posteo.`;

function createServer() {
	const props = getMcpAuthContext()?.props as Props | undefined;
	const server = new McpServer(
		{ name: "Granito", version: "0.2.0" },
		{ instructions: `${INSTRUCCIONES}\nEstás hablando con ${props?.adminName ?? props?.email ?? "un admin"}.` },
	);
	registrarConsultas(server);
	registrarPlacas(server);
	return server;
}

const mcpHandler = createMcpHandler(createServer);

const apiHandler = {
	async fetch(request: Request, bindings: Env, ctx: ExecutionContext) {
		// Segundo candado: el token es válido (pasó Access), pero además el email
		// tiene que seguir en public.admins. Si lo sacamos, deja de andar enseguida.
		const props = (ctx as ExecutionContext & { props?: Props }).props;
		const admin = await findAdmin(props?.email);
		if (!admin) {
			return new Response(
				JSON.stringify({ error: "forbidden", error_description: "Este email no es admin de Granito." }),
				{ status: 403, headers: { "Content-Type": "application/json" } },
			);
		}
		if (props) props.adminName = admin.display_name ?? admin.email;
		return mcpHandler(request, bindings, ctx);
	},
} satisfies ExportedHandler<Env>;

export default new OAuthProvider<Env>({
	apiHandler,
	apiRoute: "/mcp",
	authorizeEndpoint: "/authorize",
	clientRegistrationEndpoint: "/register",
	defaultHandler: { fetch: handleAccessRequest as any },
	tokenEndpoint: "/token",
	resourceMetadata: { resource: env.MCP_RESOURCE },
});
