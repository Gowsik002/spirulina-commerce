import type { FastifyReply, FastifyRequest } from 'fastify'

export function sendError(
  reply: FastifyReply,
  request: FastifyRequest,
  status: number,
  code: string,
  message: string,
): FastifyReply {
  return reply.code(status).send({
    timestamp: new Date().toISOString(),
    status,
    code,
    message,
    path: request.url,
  })
}
