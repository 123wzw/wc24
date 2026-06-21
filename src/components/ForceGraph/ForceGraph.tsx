import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as d3 from 'd3';
import type { Developer, Collaboration, GraphData } from '../../types/index.js';
import { getActivityColor, getNodeSize, getRelationshipColor, getRelationshipLabel } from '../../utils/graphColors.js';
import { useNavigate } from 'react-router-dom';

interface ForceGraphProps {
  graphData: GraphData;
  width?: number;
  height?: number;
  onNodeClick?: (developer: Developer) => void;
  highlightDeveloper?: string | null;
}

interface SimulationNode extends d3.SimulationNodeDatum {
  id: string;
  username: string;
  name: string;
  avatarUrl: string;
  commitCount: number;
  activityScore: number;
  codeStyleScore: number;
  friendlinessScore: number;
  aiTags: string[];
}

interface SimulationLink extends d3.SimulationLinkDatum<SimulationNode> {
  source: string | SimulationNode;
  target: string | SimulationNode;
  type: Collaboration['type'];
  weight: number;
  count: number;
}

const PERFORMANCE_THRESHOLD = 150;

const ForceGraph: React.FC<ForceGraphProps> = ({
  graphData,
  width = 1200,
  height = 800,
  onNodeClick,
  highlightDeveloper = null,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const simulationRef = useRef<d3.Simulation<SimulationNode, SimulationLink> | null>(null);
  const nodesRef = useRef<SimulationNode[]>([]);
  const linksRef = useRef<SimulationLink[]>([]);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const hoveredNodeRef = useRef<SimulationNode | null>(null);
  const hoveredLinkRef = useRef<SimulationLink | null>(null);

  const [hoveredNode, setHoveredNode] = useState<Developer | null>(null);
  const [hoveredLink, setHoveredLink] = useState<Collaboration | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState({ width, height });
  const navigate = useNavigate();

  const isHighPerformanceMode = graphData.nodes.length > PERFORMANCE_THRESHOLD;

  const { displayNodes, displayLinks } = useMemo(() => {
    if (!isHighPerformanceMode) {
      return { displayNodes: graphData.nodes, displayLinks: graphData.links };
    }

    const sortedNodes = [...graphData.nodes].sort((a, b) => b.commitCount - a.commitCount);
    const topNodes = new Set(sortedNodes.slice(0, PERFORMANCE_THRESHOLD).map(n => n.username));
    
    const filteredLinks = graphData.links.filter(link => {
      const source = typeof link.source === 'string' ? link.source : link.source.username;
      const target = typeof link.target === 'string' ? link.target : link.target.username;
      return topNodes.has(source) && topNodes.has(target);
    });

    return {
      displayNodes: sortedNodes.slice(0, PERFORMANCE_THRESHOLD),
      displayLinks: filteredLinks,
    };
  }, [graphData, isHighPerformanceMode]);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: rect.width || 1200,
          height: rect.height || 800,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isHighPerformanceMode) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.width * dpr;
    canvas.height = dimensions.height * dpr;
    canvas.style.width = `${dimensions.width}px`;
    canvas.style.height = `${dimensions.height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    const transform = transformRef.current;
    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.scale(transform.k, transform.k);

    const t = transformRef.current;
    const viewLeft = -t.x / t.k;
    const viewTop = -t.y / t.k;
    const viewRight = (dimensions.width - t.x) / t.k;
    const viewBottom = (dimensions.height - t.y) / t.k;

    const hoveredNodeUsernames = new Set<string>();
    if (hoveredNodeRef.current) {
      hoveredNodeUsernames.add(hoveredNodeRef.current.username);
      linksRef.current.forEach(l => {
        const source = typeof l.source === 'string' ? l.source : (l.source as SimulationNode).username;
        const target = typeof l.target === 'string' ? l.target : (l.target as SimulationNode).username;
        if (source === hoveredNodeRef.current?.username) hoveredNodeUsernames.add(target);
        if (target === hoveredNodeRef.current?.username) hoveredNodeUsernames.add(source);
      });
    }

    const isInView = (x: number | undefined, y: number | undefined, padding = 50) => {
      if (x === undefined || y === undefined) return false;
      return x >= viewLeft - padding && x <= viewRight + padding && 
             y >= viewTop - padding && y <= viewBottom + padding;
    };

    for (const link of linksRef.current) {
      const source = typeof link.source === 'object' ? link.source as SimulationNode : null;
      const target = typeof link.target === 'object' ? link.target as SimulationNode : null;
      if (!source || !target) continue;
      if (!isInView(source.x, source.y, 100) && !isInView(target.x, target.y, 100)) continue;

      const isHovered = hoveredLinkRef.current === link ||
        (hoveredNodeRef.current && (
          source.username === hoveredNodeRef.current.username ||
          target.username === hoveredNodeRef.current.username
        ));

      ctx.beginPath();
      ctx.moveTo(source.x!, source.y!);
      ctx.lineTo(target.x!, target.y!);
      ctx.strokeStyle = getRelationshipColor(link.type);
      ctx.globalAlpha = isHovered ? 1 : (hoveredNodeRef.current || hoveredLinkRef.current ? 0.1 : 0.4);
      ctx.lineWidth = (1 + link.weight * 0.5) / t.k;
      ctx.setLineDash(link.type === 'REVIEW' ? [5 / t.k, 3 / t.k] : []);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    for (const node of nodesRef.current) {
      if (!isInView(node.x, node.y, 50)) continue;

      const isHovered = hoveredNodeRef.current?.username === node.username ||
        (hoveredNodeRef.current && hoveredNodeUsernames.has(node.username));
      const isDimmed = (hoveredNodeRef.current || hoveredLinkRef.current) && !isHovered;

      const r = getNodeSize(node.commitCount);
      const scale = isHovered ? 1.3 : 1;
      const isGold = node.codeStyleScore >= 80 && node.friendlinessScore >= 75;
      const isCold = !isGold && node.friendlinessScore < 30;

      const glowColor = isGold ? '#FFD700' : (isCold ? '#64748B' : null);
      if (glowColor) {
        const glowRadius = r * scale * 1.6;
        const glow = ctx.createRadialGradient(node.x!, node.y!, r * scale * 0.4, node.x!, node.y!, glowRadius);
        glow.addColorStop(0, glowColor + 'aa');
        glow.addColorStop(0.5, glowColor + '44');
        glow.addColorStop(1, glowColor + '00');
        ctx.globalAlpha = isDimmed ? 0.1 : 1;
        ctx.beginPath();
        ctx.arc(node.x!, node.y!, glowRadius, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      const gradient = ctx.createRadialGradient(node.x!, node.y!, 0, node.x!, node.y!, r * scale);
      const baseColor = isGold ? '#FACC15' : (isCold ? '#475569' : getActivityColor(node.activityScore));
      gradient.addColorStop(0, baseColor);
      gradient.addColorStop(0.7, baseColor + 'cc');
      gradient.addColorStop(1, baseColor + '33');

      ctx.globalAlpha = isDimmed ? 0.2 : 1;
      ctx.beginPath();
      ctx.arc(node.x!, node.y!, r * scale, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = isGold ? '#FFEE58' : (isCold ? '#94A3B8' : baseColor);
      ctx.lineWidth = (glowColor ? 3.5 : 2) / t.k;
      ctx.stroke();

      if (t.k > 0.5) {
        ctx.globalAlpha = isDimmed ? 0.2 : 1;
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `${Math.max(10, 11 / t.k)}px Space Grotesk, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 3;
        ctx.fillText(node.username, node.x!, node.y! + r * scale + 15 / t.k);
        ctx.shadowBlur = 0;
        if (isGold) {
          ctx.font = `${Math.max(10, 13 / t.k)}px sans-serif`;
          ctx.fillText('🏆', node.x!, node.y! - r * scale - 12 / t.k);
        } else if (isCold) {
          ctx.font = `${Math.max(10, 13 / t.k)}px sans-serif`;
          ctx.fillText('❄️', node.x!, node.y! - r * scale - 12 / t.k);
        }
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }, [dimensions, isHighPerformanceMode]);

  useEffect(() => {
    if (!svgRef.current || !displayNodes.length) return;

    if (simulationRef.current) {
      simulationRef.current.stop();
    }

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const nodes: SimulationNode[] = displayNodes.map(d => ({
      ...d,
      x: Math.random() * dimensions.width,
      y: Math.random() * dimensions.height,
    }));

    const links: SimulationLink[] = displayLinks.map(l => ({
      ...l,
      source: typeof l.source === 'string' ? l.source : l.source.username,
      target: typeof l.target === 'string' ? l.target : l.target.username,
    }));

    nodesRef.current = nodes;
    linksRef.current = links;

    if (isHighPerformanceMode && canvasRef.current) {
      svg.style('display', 'none');

      const canvas = d3.select(canvasRef.current);
      canvas.style('display', 'block');

      const zoom = d3.zoom<HTMLCanvasElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', (event) => {
          transformRef.current = event.transform;
          drawCanvas();
        });

      (canvas as any).call(zoom);

      canvas.on('mousemove', (event: MouseEvent) => {
        const rect = canvasRef.current!.getBoundingClientRect();
        const mx = (event.clientX - rect.left - transformRef.current.x) / transformRef.current.k;
        const my = (event.clientY - rect.top - transformRef.current.y) / transformRef.current.k;

        let foundNode: SimulationNode | null = null;
        let minDist = Infinity;

        for (const node of nodesRef.current) {
          if (node.x === undefined || node.y === undefined) continue;
          const dist = Math.hypot(node.x - mx, node.y - my);
          const r = getNodeSize(node.commitCount) + 10;
          if (dist < r && dist < minDist) {
            minDist = dist;
            foundNode = node;
          }
        }

        hoveredNodeRef.current = foundNode;
        setHoveredNode(foundNode as Developer | null);
        setTooltipPosition({ x: event.clientX + 15, y: event.clientY + 15 });

        if (foundNode) {
          drawCanvas();
        } else if (hoveredLinkRef.current) {
          drawCanvas();
        }
      });

      canvas.on('mouseleave', () => {
        hoveredNodeRef.current = null;
        hoveredLinkRef.current = null;
        setHoveredNode(null);
        setHoveredLink(null);
        drawCanvas();
      });

      canvas.on('click', (event: MouseEvent) => {
        const rect = canvasRef.current!.getBoundingClientRect();
        const mx = (event.clientX - rect.left - transformRef.current.x) / transformRef.current.k;
        const my = (event.clientY - rect.top - transformRef.current.y) / transformRef.current.k;

        for (const node of nodesRef.current) {
          if (node.x === undefined || node.y === undefined) continue;
          const dist = Math.hypot(node.x - mx, node.y - my);
          const r = getNodeSize(node.commitCount) + 5;
          if (dist < r) {
            if (onNodeClick) {
              onNodeClick(node as Developer);
            } else {
              navigate(`/developer/${node.username}`);
            }
            break;
          }
        }
      });

      const simulation = d3.forceSimulation<SimulationNode>(nodes)
        .force('link', d3.forceLink<SimulationNode, SimulationLink>(links)
          .id(d => d.username)
          .distance(d => 80 + (10 - (d as SimulationLink).weight) * 10)
          .strength(d => 0.15 + (d as SimulationLink).weight * 0.03))
        .force('charge', d3.forceManyBody().strength(-250))
        .force('center', d3.forceCenter(dimensions.width / 2, dimensions.height / 2))
        .force('collision', d3.forceCollide<SimulationNode>().radius(d => getNodeSize(d.commitCount) + 8))
        .alphaDecay(0.02)
        .velocityDecay(0.4);

      let frameId: number;
      const ticked = () => {
        drawCanvas();
        frameId = requestAnimationFrame(ticked);
      };

      simulation.on('tick', () => {});
      simulation.on('end', () => {
        cancelAnimationFrame(frameId);
        drawCanvas();
      });

      frameId = requestAnimationFrame(ticked);
      simulationRef.current = simulation;
      drawCanvas();

      return () => {
        cancelAnimationFrame(frameId);
        simulation.stop();
      };
    }

    svg.style('display', 'block');
    if (canvasRef.current) {
      d3.select(canvasRef.current).style('display', 'none');
    }

    const defs = svg.append('defs');
    
    const gradients = [
      { id: 'gradient-0', start: '#0891b2', end: '#06b6d4' },
      { id: 'gradient-20', start: '#16a34a', end: '#22c55e' },
      { id: 'gradient-40', start: '#ca8a04', end: '#eab308' },
      { id: 'gradient-60', start: '#ea580c', end: '#f97316' },
      { id: 'gradient-80', start: '#dc2626', end: '#ef4444' },
    ];

    gradients.forEach(g => {
      const gradient = defs.append('radialGradient')
        .attr('id', g.id)
        .attr('cx', '50%')
        .attr('cy', '50%')
        .attr('r', '50%');
      
      gradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', g.end);
      
      gradient.append('stop')
        .attr('offset', '70%')
        .attr('stop-color', g.start);
      
      gradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', g.start)
        .attr('stop-opacity', '0.8');
    });

    const goldGlow = defs.append('filter')
      .attr('id', 'gold-glow')
      .attr('x', '-100%')
      .attr('y', '-100%')
      .attr('width', '300%')
      .attr('height', '300%');
    goldGlow.append('feGaussianBlur')
      .attr('stdDeviation', '4')
      .attr('result', 'coloredBlur');
    const goldMerge = goldGlow.append('feMerge');
    goldMerge.append('feMergeNode').attr('in', 'coloredBlur');
    goldMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    const coldGlow = defs.append('filter')
      .attr('id', 'cold-glow')
      .attr('x', '-100%')
      .attr('y', '-100%')
      .attr('width', '300%')
      .attr('height', '300%');
    coldGlow.append('feGaussianBlur')
      .attr('stdDeviation', '3')
      .attr('result', 'coloredBlur');
    const coldMerge = coldGlow.append('feMerge');
    coldMerge.append('feMergeNode').attr('in', 'coloredBlur');
    coldMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    const container = svg.append('g').attr('class', 'container');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
      });

    svg.call(zoom);

    const linkGroup = container.append('g').attr('class', 'links');
    const nodeGroup = container.append('g').attr('class', 'nodes');

    const simulation = d3.forceSimulation<SimulationNode>(nodes)
      .force('link', d3.forceLink<SimulationNode, SimulationLink>(links)
        .id(d => d.username)
        .distance(d => 100 + (10 - (d as SimulationLink).weight) * 15)
        .strength(d => 0.3 + (d as SimulationLink).weight * 0.05))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(dimensions.width / 2, dimensions.height / 2))
      .force('collision', d3.forceCollide<SimulationNode>().radius(d => getNodeSize(d.commitCount) + 10))
      .alphaDecay(0.03);

    const link = linkGroup.selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', d => getRelationshipColor(d.type))
      .attr('stroke-opacity', 0.4)
      .attr('stroke-width', d => 1 + (d as SimulationLink).weight * 0.5)
      .attr('stroke-dasharray', d => d.type === 'REVIEW' ? '5,3' : 'none');

    const node = nodeGroup.selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(d3.drag<SVGGElement, SimulationNode>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    node.append('circle')
      .attr('class', 'node-main-circle')
      .attr('r', d => getNodeSize(d.commitCount))
      .attr('fill', d => {
        const isGold = d.codeStyleScore >= 80 && d.friendlinessScore >= 75;
        const isCold = !isGold && d.friendlinessScore < 30;
        return isGold ? '#FACC15' : (isCold ? '#475569' : `url(#gradient-${Math.floor(d.activityScore / 20) * 20})`);
      })
      .attr('stroke', d => {
        const isGold = d.codeStyleScore >= 80 && d.friendlinessScore >= 75;
        const isCold = !isGold && d.friendlinessScore < 30;
        return isGold ? '#FFEE58' : (isCold ? '#94A3B8' : getActivityColor(d.activityScore));
      })
      .attr('stroke-width', d => {
        const isGold = d.codeStyleScore >= 80 && d.friendlinessScore >= 75;
        const isCold = !isGold && d.friendlinessScore < 30;
        return isGold || isCold ? 3.5 : 2;
      })
      .attr('filter', d => {
        const isGold = d.codeStyleScore >= 80 && d.friendlinessScore >= 75;
        const isCold = !isGold && d.friendlinessScore < 30;
        return isGold ? 'url(#gold-glow)' : (isCold ? 'url(#cold-glow)' : 'none');
      });

    node.append('text')
      .attr('class', 'node-badge')
      .attr('text-anchor', 'middle')
      .attr('font-size', '14px')
      .attr('dy', d => -getNodeSize(d.commitCount) - 8)
      .text(d => {
        const isGold = d.codeStyleScore >= 80 && d.friendlinessScore >= 75;
        const isCold = !isGold && d.friendlinessScore < 30;
        return isGold ? '🏆' : (isCold ? '❄️' : '');
      });

    node.append('text')
      .attr('dy', d => getNodeSize(d.commitCount) + 15)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .text(d => d.username)
      .style('text-shadow', '0 1px 3px rgba(0,0,0,0.8)')
      .style('pointer-events', 'none');

    node.on('mouseenter', (event, d) => {
      setHoveredNode(d as Developer);
      setTooltipPosition({ x: event.clientX + 15, y: event.clientY + 15 });
      
      d3.select(event.currentTarget).select('circle')
        .transition()
        .duration(200)
        .attr('r', getNodeSize(d.commitCount) * 1.3);

      const connectedUsernames = new Set<string>();
      connectedUsernames.add(d.username);
      
      links.forEach(l => {
        const source = typeof l.source === 'string' ? l.source : (l.source as SimulationNode).username;
        const target = typeof l.target === 'string' ? l.target : (l.target as SimulationNode).username;
        if (source === d.username) connectedUsernames.add(target);
        if (target === d.username) connectedUsernames.add(source);
      });

      node.style('opacity', n => connectedUsernames.has(n.username) ? 1 : 0.2);
      link.style('opacity', l => {
        const source = typeof l.source === 'string' ? l.source : (l.source as SimulationNode).username;
        const target = typeof l.target === 'string' ? l.target : (l.target as SimulationNode).username;
        return source === d.username || target === d.username ? 1 : 0.1;
      });
    })
    .on('mousemove', (event) => {
      setTooltipPosition({ x: event.clientX + 15, y: event.clientY + 15 });
    })
    .on('mouseleave', () => {
      setHoveredNode(null);
      node.select('circle')
        .transition()
        .duration(200)
        .attr('r', d => getNodeSize(d.commitCount));
      node.style('opacity', 1);
      link.style('opacity', 1);
    })
    .on('click', (event, d) => {
      if (onNodeClick) {
        onNodeClick(d as Developer);
      } else {
        navigate(`/developer/${d.username}`);
      }
    });

    if (highlightDeveloper) {
      const connectedUsernames = new Set<string>();
      connectedUsernames.add(highlightDeveloper);
      
      links.forEach(l => {
        const source = typeof l.source === 'string' ? l.source : (l.source as SimulationNode).username;
        const target = typeof l.target === 'string' ? l.target : (l.target as SimulationNode).username;
        if (source === highlightDeveloper) connectedUsernames.add(target);
        if (target === highlightDeveloper) connectedUsernames.add(source);
      });

      node.style('opacity', n => connectedUsernames.has(n.username) ? 1 : 0.2);
      link.style('opacity', l => {
        const source = typeof l.source === 'string' ? l.source : (l.source as SimulationNode).username;
        const target = typeof l.target === 'string' ? l.target : (l.target as SimulationNode).username;
        return source === highlightDeveloper || target === highlightDeveloper ? 1 : 0.1;
      });

      node.filter(d => d.username === highlightDeveloper)
        .select('circle')
        .transition()
        .duration(500)
        .attr('r', d => getNodeSize(d.commitCount) * 1.5)
        .attr('stroke-width', 4);
    }

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as SimulationNode).x!)
        .attr('y1', d => (d.source as SimulationNode).y!)
        .attr('x2', d => (d.target as SimulationNode).x!)
        .attr('y2', d => (d.target as SimulationNode).y!);

      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    simulationRef.current = simulation;

    return () => {
      simulation.stop();
    };
  }, [displayNodes, displayLinks, dimensions, highlightDeveloper, navigate, onNodeClick, isHighPerformanceMode, drawCanvas]);

  const resetView = useCallback(() => {
    if (isHighPerformanceMode && canvasRef.current) {
      const canvas = d3.select(canvasRef.current);
      transformRef.current = d3.zoomIdentity;
      canvas.transition().duration(750).call(
        d3.zoom<HTMLCanvasElement, unknown>().transform as any,
        d3.zoomIdentity
      );
      drawCanvas();
    } else if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition().duration(750).call(
        d3.zoom<SVGSVGElement, unknown>().transform as any,
        d3.zoomIdentity
      );
    }
  }, [isHighPerformanceMode, drawCanvas]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-950/50 rounded-xl overflow-hidden">
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="w-full h-full absolute top-0 left-0"
        style={{ background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 100%)' }}
      />
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="w-full h-full absolute top-0 left-0"
        style={{ 
          background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 100%)',
          display: 'none'
        }}
      />

      <div className="absolute top-4 right-4 flex flex-col gap-2 z-10">
        <button
          onClick={resetView}
          className="px-3 py-2 bg-slate-800/80 backdrop-blur-sm text-slate-200 rounded-lg hover:bg-slate-700/80 transition-all border border-slate-700 text-sm"
        >
          重置视图
        </button>
        {isHighPerformanceMode && (
          <div className="px-3 py-2 bg-amber-900/60 backdrop-blur-sm text-amber-200 rounded-lg border border-amber-700/50 text-xs">
            高性能模式 · 显示前 {PERFORMANCE_THRESHOLD} 个核心节点
          </div>
        )}
      </div>

      <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-md rounded-xl p-4 border border-slate-700/50 max-w-xs z-10">
        <h4 className="text-slate-200 text-sm font-semibold mb-3">图例说明</h4>
        <div className="space-y-2">
          <div className="text-xs text-slate-400 mb-2 flex items-center gap-2">
            <span className="inline-block w-1 h-1 rounded-full bg-amber-400"></span>
            AI 贡献分类
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-yellow-400 shadow-lg" style={{ boxShadow: '0 0 8px #FACC15' }}></div>
            <span className="text-xs text-slate-300">🏆 金牌贡献者 (代码风格≥80 且 友好度≥75)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-slate-500" style={{ boxShadow: '0 0 6px #64748B' }}></div>
            <span className="text-xs text-slate-300">❄️ 冷漠贡献者 (友好度&lt;30)</span>
          </div>
          <div className="border-t border-slate-700 my-2"></div>
          <div className="text-xs text-slate-400 mb-2">节点颜色 - 活跃度</div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-cyan-500"></div>
            <span className="text-xs text-slate-300">低 (0-20)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span className="text-xs text-slate-300">较低 (20-40)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <span className="text-xs text-slate-300">中等 (40-60)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-500"></div>
            <span className="text-xs text-slate-300">较高 (60-80)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span className="text-xs text-slate-300">高 (80-100)</span>
          </div>
          <div className="border-t border-slate-700 my-2"></div>
          <div className="text-xs text-slate-400 mb-2">节点大小 - 代码提交量</div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-slate-400"></div>
            <div className="w-4 h-4 rounded-full bg-slate-400"></div>
            <div className="w-6 h-6 rounded-full bg-slate-400"></div>
            <span className="text-xs text-slate-300">少 → 多</span>
          </div>
          <div className="border-t border-slate-700 my-2"></div>
          <div className="text-xs text-slate-400 mb-2">连线类型</div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-0.5 bg-purple-500" style={{ borderStyle: 'dashed' }}></div>
            <span className="text-xs text-slate-300">代码评审</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-0.5 bg-cyan-500"></div>
            <span className="text-xs text-slate-300">共同提交</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-0.5 bg-green-500"></div>
            <span className="text-xs text-slate-300">讨论互动</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-0.5 bg-orange-500"></div>
            <span className="text-xs text-slate-300">合并分支</span>
          </div>
        </div>
      </div>

      {(hoveredNode || hoveredLink) && (
        <div
          className="fixed z-50 pointer-events-none bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-700 shadow-2xl p-4 min-w-[260px]"
          style={{
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: 'translate3d(0,0,0)',
          }}
        >
          {hoveredNode && (
            <div className="space-y-3">
              {(() => {
                const isGold = (hoveredNode as any).codeStyleScore >= 80 && (hoveredNode as any).friendlinessScore >= 75;
                const isCold = !isGold && (hoveredNode as any).friendlinessScore < 30;
                return (
                  <>
                    {isGold && (
                      <div className="text-xs text-yellow-300 font-semibold bg-yellow-900/40 rounded-lg px-2 py-1 mb-1 flex items-center gap-1">
                        🏆 金牌贡献者
                      </div>
                    )}
                    {isCold && (
                      <div className="text-xs text-slate-300 font-semibold bg-slate-700/50 rounded-lg px-2 py-1 mb-1 flex items-center gap-1">
                        ❄️ 冷漠贡献者
                      </div>
                    )}
                  </>
                );
              })()}
              <div className="flex items-center gap-3">
                <img
                  src={hoveredNode.avatarUrl}
                  alt={hoveredNode.username}
                  className="w-10 h-10 rounded-full border-2"
                  style={{ borderColor: getActivityColor(hoveredNode.activityScore) }}
                />
                <div>
                  <div className="text-slate-100 font-semibold">{hoveredNode.name}</div>
                  <div className="text-slate-400 text-sm">@{hoveredNode.username}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">提交数</div>
                  <div className="text-slate-200 font-semibold">{hoveredNode.commitCount}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">活跃度</div>
                  <div className="font-semibold" style={{ color: getActivityColor(hoveredNode.activityScore) }}>
                    {hoveredNode.activityScore.toFixed(0)}
                  </div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">PR数</div>
                  <div className="text-slate-200 font-semibold">{hoveredNode.prCount}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">评审数</div>
                  <div className="text-slate-200 font-semibold">{hoveredNode.reviewCount}</div>
                </div>
              </div>
              <div className="border-t border-slate-700/50 pt-2">
                <div className="text-xs text-slate-400 mb-1">AI 分析评分</div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">代码风格</span>
                    <span className="font-mono text-amber-300 font-semibold">{(hoveredNode as any).codeStyleScore ?? '-'}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(5, (hoveredNode as any).codeStyleScore ?? 0)}%`,
                        background: 'linear-gradient(90deg,#f59e0b,#facc15)',
                      }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-400">友好度</span>
                    <span className="font-mono text-emerald-300 font-semibold">{(hoveredNode as any).friendlinessScore ?? '-'}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(5, (hoveredNode as any).friendlinessScore ?? 0)}%`,
                        background: 'linear-gradient(90deg,#10b981,#34d399)',
                      }}
                    ></div>
                  </div>
                </div>
              </div>
              {((hoveredNode as any).aiTags?.length > 0) && (
                <div className="flex flex-wrap gap-1">
                  {(hoveredNode as any).aiTags.slice(0, 4).map((tag: string, i: number) => (
                    <span
                      key={i}
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        tag.includes('🏆') ? 'bg-yellow-900/50 text-yellow-200' :
                        tag.includes('❄️') ? 'bg-slate-700/70 text-slate-200' :
                        'bg-slate-800/80 text-slate-300'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <div className="text-xs text-slate-500 text-center pt-1">
                点击查看详细信息 →
              </div>
            </div>
          )}
          {hoveredLink && (
            <div className="space-y-2">
              <div className="text-slate-100 font-semibold flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: getRelationshipColor(hoveredLink.type) }}
                ></div>
                {getRelationshipLabel(hoveredLink.type)}
              </div>
              <div className="text-sm text-slate-400">
                <span className="text-cyan-400">
                  {typeof hoveredLink.source === 'string' ? hoveredLink.source : (hoveredLink.source as SimulationNode).username}
                </span>
                {' → '}
                <span className="text-green-400">
                  {typeof hoveredLink.target === 'string' ? hoveredLink.target : (hoveredLink.target as SimulationNode).username}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">交互次数</div>
                  <div className="text-slate-200 font-semibold">{hoveredLink.count}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs">关系权重</div>
                  <div className="text-slate-200 font-semibold">{hoveredLink.weight}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ForceGraph;
