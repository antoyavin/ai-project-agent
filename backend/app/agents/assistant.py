"""
LangChain agent orchestration.
Supports both tool-calling (OpenAI-compatible) and ReAct (Ollama).
"""
import json
from typing import List, Optional
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from app.agents.prompts import SYSTEM_PROMPT
from app.agents.tools import ALL_TOOLS
from app.services.llm_factory import create_llm, _get_effective_settings


async def run_assistant(
    user_message: str,
    project_id: int,
    chat_history: List[dict],  # [{"role": "user"|"assistant", "content": "..."}]
    db_settings=None,
) -> dict:
    """
    Run the PMBOK assistant agent for a given user message.
    Returns {"content": str, "structured_data": dict | None}.
    """
    provider, *_ = _get_effective_settings(db_settings)

    llm = create_llm(db_settings)

    # Build LangChain message history
    lc_history = []
    for msg in chat_history[-20:]:  # Last 20 messages for context window
        if msg["role"] == "user":
            lc_history.append(HumanMessage(content=msg["content"]))
        elif msg["role"] == "assistant":
            lc_history.append(AIMessage(content=msg["content"]))

    # Inject project_id context into system prompt
    system = SYSTEM_PROMPT + f"\n\nCurrent project_id: {project_id}. Always use this when calling tools. Always use tools when relevant. Do NOT answer from memory if a tool exists."

    try:
        # Try tool-calling agent first (works with OpenAI-compatible)
        if provider == "openai_compatible":
            response = await _run_tool_calling_agent(
                llm, system, lc_history, user_message
            )
        else:
            # Ollama: use ReAct agent or plain LLM with tools in prompt
            response = await _run_react_agent(
                llm, system, lc_history, user_message
            )
    except Exception as e:
        # Fallback: plain LLM without tools
        response = await _run_plain_llm(llm, system, lc_history, user_message, error=str(e))

    return response


async def _run_tool_calling_agent(llm, system, lc_history, user_message) -> dict:
    from langchain_core.messages import SystemMessage, HumanMessage

    # 🔥 Bind tools directement
    llm_with_tools = llm.bind_tools(ALL_TOOLS)

    messages = (
        [SystemMessage(content=system)]
        + lc_history
        + [HumanMessage(content=user_message)]
    )

    response = await llm_with_tools.ainvoke(messages)

    # 🔍 DEBUG
    print("RAW RESPONSE:", response)

    # 👉 Si tool call
    if hasattr(response, "tool_calls") and response.tool_calls:
        tool_outputs = []

        for tool_call in response.tool_calls:
            tool_name = tool_call["name"]
            tool_args = tool_call["args"]

            tool = next(t for t in ALL_TOOLS if t.name == tool_name)

            result = tool.invoke(tool_args)
            tool_outputs.append(result)

        # 👉 renvoyer au modèle avec les résultats
        messages.append(response)

        for tool_call, output in zip(response.tool_calls, tool_outputs):
            from langchain_core.messages import ToolMessage
            messages.append(
                ToolMessage(
                    content=output,
                    tool_call_id=tool_call["id"],
                )
            )

        final_response = await llm_with_tools.ainvoke(messages)

        return {"content": final_response.content, "structured_data": None}

    # 👉 sinon réponse normale
    return {"content": response.content, "structured_data": None}


async def _run_react_agent(llm, system, lc_history, user_message) -> dict:
    from langchain.agents import AgentExecutor, create_react_agent
    from langchain_core.prompts import PromptTemplate
    from langchain.tools.render import render_text_description

    tool_desc = render_text_description(ALL_TOOLS)
    tool_names = ", ".join(t.name for t in ALL_TOOLS)

    react_prompt = PromptTemplate.from_template(
        system + "\n\nTools available:\n" + tool_desc +
        "\n\nUse the following format:\n"
        "Question: the input question\n"
        "Thought: your reasoning\n"
        "Action: tool name (one of: " + tool_names + ")\n"
        "Action Input: tool input\n"
        "Observation: tool result\n"
        "... (repeat as needed)\n"
        "Thought: I now know the final answer\n"
        "Final Answer: your response\n\n"
        "Question: {input}\nThought:{agent_scratchpad}"
    )

    agent = create_react_agent(llm, ALL_TOOLS, react_prompt)
    executor = AgentExecutor(
        agent=agent, tools=ALL_TOOLS, verbose=True,
        max_iterations=6, handle_parsing_errors=True,
    )

    result = await executor.ainvoke({"input": user_message, "chat_history": lc_history})
    content = result.get("output", "")
    return {"content": content, "structured_data": None}


async def _run_plain_llm(llm, system, lc_history, user_message, error="") -> dict:
    """Fallback: plain LLM chat without tools."""
    messages = [SystemMessage(content=system)] + lc_history + [HumanMessage(content=user_message)]
    if error:
        messages[0] = SystemMessage(
            content=system + f"\n\n[Note: Tool use is unavailable ({error}). Answer from general knowledge.]"
        )
    response = await llm.ainvoke(messages)
    return {"content": str(response.content), "structured_data": None}


async def generate_artifact(
    artifact_type: str,
    project_id: int,
    context: dict,
    db_settings=None,
) -> dict:
    """
    Generate a PMBOK artifact using the LLM.
    artifact_type: "charter" | "wbs" | "risk_register" | "quality_plan" | "raci"
    """
    from app.agents.prompts import CHARTER_GENERATION_PROMPT, WBS_GENERATION_PROMPT

    llm = create_llm(db_settings)

    prompts = {
        "charter": CHARTER_GENERATION_PROMPT,
        "wbs": WBS_GENERATION_PROMPT,
    }

    base_prompt = prompts.get(artifact_type, f"Generate a {artifact_type} artifact based on the project context.")
    full_prompt = f"{base_prompt}\n\nProject context:\n{json.dumps(context, indent=2)}"

    messages = [
        SystemMessage(content=SYSTEM_PROMPT + "\nReturn ONLY valid JSON."),
        HumanMessage(content=full_prompt),
    ]

    response = await llm.ainvoke(messages)
    return {
        "artifact_type": artifact_type,
        "content": str(response.content),
        "structured_data": None,
    }

