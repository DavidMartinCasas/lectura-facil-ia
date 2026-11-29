// SPDX-License-Identifier: Apache-2.0
using System.ClientModel;
using System.ClientModel.Primitives;
using System.Text.Json.Nodes;

namespace LecturaFacil.Infrastructure.Llm;

/// <summary>
/// Añade campos al cuerpo de cada petición de chat para que los modelos que razonan (Qwen3, Gemma 4…) respondan sin
/// razonar antes. Cada servidor entiende una vía distinta:
/// <list type="bullet">
/// <item><see cref="LlmProviderOptions.DisableThinking"/>: <c>"chat_template_kwargs": {"enable_thinking": false}</c>
/// (llama.cpp, llama-swap, vLLM).</item>
/// <item><see cref="LlmProviderOptions.ReasoningEffort"/>: <c>"reasoning_effort": "none"</c> u otro nivel (la API de
/// OpenAI y servicios compatibles que rechazan <c>chat_template_kwargs</c>).</item>
/// </list>
/// El SDK de OpenAI no tiene una opción estable para campos extra, por eso se hace en el pipeline HTTP.
/// </summary>
internal sealed class RequestBodyFieldsPolicy(bool disableThinking, string? reasoningEffort) : PipelinePolicy
{
    /// <summary>La política para un proveedor, o null si no tiene nada que añadir.</summary>
    public static RequestBodyFieldsPolicy? For(LlmProviderOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var effort = options.ReasoningEffortLevel;
        return options.DisableThinking || effort is not null
            ? new RequestBodyFieldsPolicy(options.DisableThinking, effort)
            : null;
    }

    public override void Process(PipelineMessage message, IReadOnlyList<PipelinePolicy> pipeline, int currentIndex)
    {
        AddFields(message);
        ProcessNext(message, pipeline, currentIndex);
    }

    public override async ValueTask ProcessAsync(PipelineMessage message, IReadOnlyList<PipelinePolicy> pipeline, int currentIndex)
    {
        AddFields(message);
        await ProcessNextAsync(message, pipeline, currentIndex).ConfigureAwait(false);
    }

    private void AddFields(PipelineMessage message)
    {
        if (message.Request.Content is not { } content)
        {
            return;
        }

        using var buffer = new MemoryStream();
        content.WriteTo(buffer);
        if (JsonNode.Parse(buffer.ToArray()) is not JsonObject body)
        {
            return;
        }

        if (disableThinking)
        {
            var arguments = body["chat_template_kwargs"] as JsonObject ?? [];
            arguments["enable_thinking"] = false;
            body["chat_template_kwargs"] = arguments;
        }

        if (reasoningEffort is not null)
        {
            body["reasoning_effort"] = reasoningEffort;
        }

        message.Request.Content = BinaryContent.Create(BinaryData.FromString(body.ToJsonString()));
    }
}
