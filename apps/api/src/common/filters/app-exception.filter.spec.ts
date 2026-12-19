import { ArgumentsHost, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { AppExceptionFilter, type ErrorBody } from './app-exception.filter.js';
import { ConflictError } from '../errors/app-error.js';

function createHost() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', url: '/test', originalUrl: '/api/test' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, body: () => json.mock.calls[0][0] as ErrorBody };
}

describe('AppExceptionFilter', () => {
  const filter = new AppExceptionFilter();

  it('responds an AppError with its status, code and details', () => {
    const { host, status, body } = createHost();
    filter.catch(new ConflictError('ACCOUNT_NAME_TAKEN', 'Nome em uso', { name: 'x' }), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(body()).toMatchObject({
      statusCode: 409,
      code: 'ACCOUNT_NAME_TAKEN',
      message: 'Nome em uso',
      details: { name: 'x' },
      path: '/api/test',
    });
  });

  it('maps a Nest HttpException to a generic code', () => {
    const { host, status, body } = createHost();
    filter.catch(new NotFoundException(), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(body().code).toBe('NOT_FOUND');
  });

  it('answers a body over the limit in Portuguese', () => {
    const { host, status, body } = createHost();
    filter.catch(new PayloadTooLargeException('request entity too large'), host);

    expect(status).toHaveBeenCalledWith(413);
    expect(body()).toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'O arquivo passa de 16 MB.',
    });
  });

  it('hides unexpected errors behind INTERNAL_ERROR', () => {
    const { host, status, body } = createHost();
    vi.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
    filter.catch(new Error('database exploded'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(body()).toMatchObject({ code: 'INTERNAL_ERROR', message: 'Erro interno' });
  });
});
