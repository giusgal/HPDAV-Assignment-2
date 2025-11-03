import * as d3 from 'd3';

class ScatterplotD3 {
    margin = {top: 100, right: 10, bottom: 50, left: 100};
    size;
    height;
    width;
    matSvg;
    defaultOpacity = 0.3;
    transitionDuration = 1000;
    circleRadius = 3;
    xScale;
    yScale;
    brush;
    controllerMethods;
    isClearingBrushProgrammatically = false; // Flag to prevent event firing when clearing brush

    constructor(el){
        this.el=el;
    };

    brushed(event) {
        // Ignore if we're clearing the brush programmatically
        if (this.isClearingBrushProgrammatically) {
            return;
        }
        
        if (!event.selection) {
            this.updateVisualState(this.matSvg.selectAll(".point-group"), false);
            if (this.controllerMethods) {
                this.controllerMethods.handleOnClick(null);
            }
            return;
        }

        const [[x0, y0], [x1, y1]] = event.selection;
        
        const selectedPoints = this.matSvg.selectAll(".point-group")
            .filter(d => {
                const xPos = this.xScale(d[this.currentXAttribute]);
                const yPos = this.yScale(d[this.currentYAttribute]);
                return x0 <= xPos && xPos <= x1 && y0 <= yPos && yPos <= y1;
            });

        this.updateVisualState(this.matSvg.selectAll(".point-group"), false);
        this.updateVisualState(selectedPoints, true);

        // Extract the actual data from the selection and pass to controller
        const selectedData = selectedPoints.data();
        if (this.controllerMethods && selectedData.length > 0) {
            this.controllerMethods.handleOnClick(selectedData);
        }
    };

    create = function (config) {
        this.size = {width: config.size.width, height: config.size.height};

        this.width = this.size.width - this.margin.left - this.margin.right;
        this.height = this.size.height - this.margin.top - this.margin.bottom;
        
        this.matSvg = d3.select(this.el).append("svg")
            .attr("width", this.width + this.margin.left + this.margin.right)
            .attr("height", this.height + this.margin.top + this.margin.bottom)
            .append("g")
            .attr("transform", "translate(" + this.margin.left + "," + this.margin.top + ")");

        this.xScale = d3.scaleLinear().range([0, this.width]);
        this.yScale = d3.scaleLinear().range([this.height, 0]);

        this.matSvg.append("g")
            .attr("class", "x-axis")
            .attr("transform", "translate(0," + this.height + ")");

        this.matSvg.append("g")
            .attr("class", "y-axis");

        // Add X-axis label
        this.matSvg.append("text")
            .attr("class", "x-axis-label")
            .attr("text-anchor", "middle")
            .attr("x", this.width / 2)
            .attr("y", this.height + 40)
            .style("font-size", "14px")
            .style("font-weight", "600")
            .style("fill", "#2d3748")
            .text("Area (sqft)");

        // Add Y-axis label
        this.matSvg.append("text")
            .attr("class", "y-axis-label")
            .attr("text-anchor", "middle")
            .attr("transform", "rotate(-90)")
            .attr("x", -this.height / 2)
            .attr("y", -60)
            .style("font-size", "14px")
            .style("font-weight", "600")
            .style("fill", "#2d3748")
            .text("Price ($)");

        // Initialize brush
        this.brush = d3.brush()
            .extent([[0, 0], [this.width, this.height]])
            .on("start brush end", (event) => this.brushed(event));

        // Add brush container
        this.matSvg.append("g")
            .attr("class", "brush")
            .call(this.brush);
    }

    updateVisualState(selection, selected) {
        selection
            .style("opacity", selected ? 1 : this.defaultOpacity)
            .select(".point")
            .attr("stroke-width", selected ? 2 : 0);
    }

    updateMarkers(selection, xAttribute, yAttribute) {
        selection
            .transition()
            .duration(this.transitionDuration)
            .attr("transform", item => {
                const xValue = item[xAttribute];
                const yValue = item[yAttribute];
                
                // Check for valid values
                if (xValue === undefined || xValue === null || isNaN(xValue) ||
                    yValue === undefined || yValue === null || isNaN(yValue)) {
                    // Hide invalid points by moving them off-screen
                    return `translate(-1000,-1000)`;
                }
                
                const xPos = this.xScale(xValue);
                const yPos = this.yScale(yValue);
                
                // Double-check the scaled positions are valid
                if (isNaN(xPos) || isNaN(yPos)) {
                    return `translate(-1000,-1000)`;
                }
                
                return `translate(${xPos},${yPos})`;
            });
        
        this.updateVisualState(selection, false);
    }

    highlightSelectedItems(selectedItems) {
        const selectedSet = new Set(selectedItems ? selectedItems.map(d => d.index) : []);
        
        this.matSvg.selectAll(".point-group")
            .style("opacity", d => selectedSet.has(d.index) ? 1 : this.defaultOpacity)
            .select(".point")
            .attr("stroke-width", d => selectedSet.has(d.index) ? 2 : 0);
    }
    
    clearBrush() {
        // Set flag to prevent brush event from firing
        this.isClearingBrushProgrammatically = true;
        // Clear the brush selection
        this.matSvg.select(".brush").call(this.brush.move, null);
        // Reset flag after a short delay to ensure event is skipped
        setTimeout(() => {
            this.isClearingBrushProgrammatically = false;
        }, 0);
    }

    updateAxis(visData, xAttribute, yAttribute) {
        const xExtent = d3.extent(visData, d => d[xAttribute]);
        const yExtent = d3.extent(visData, d => d[yAttribute]);

        this.xScale.domain(xExtent);
        this.yScale.domain(yExtent);

        this.matSvg.select(".x-axis")
            .transition()
            .duration(500)
            .call(d3.axisBottom(this.xScale));

        this.matSvg.select(".y-axis")
            .transition()
            .duration(500)
            .call(d3.axisLeft(this.yScale));
    }


    renderScatterplot = function(visData, xAttribute, yAttribute, controllerMethods) {
        this.currentXAttribute = xAttribute;
        this.currentYAttribute = yAttribute;
        this.controllerMethods = controllerMethods;
        
        // Filter out invalid data points
        const validData = visData.filter(d => {
            const xValue = d[xAttribute];
            const yValue = d[yAttribute];
            return xValue !== undefined && xValue !== null && !isNaN(xValue) &&
                   yValue !== undefined && yValue !== null && !isNaN(yValue);
        });
        
        this.updateAxis(validData, xAttribute, yAttribute);

        this.matSvg.selectAll(".point-group")
            .data(validData, d => d.index)
            .join(
                enter => {
                    const group = enter.append("g")
                        .attr("class", "point-group")
                        .style("opacity", this.defaultOpacity)
                        .on("click", (event, d) => {
                            this.matSvg.select(".brush").call(this.brush.clear);
                            controllerMethods.handleOnClick(d);
                        });

                    group.append("circle")
                        .attr("class", "point")
                        .attr("r", this.circleRadius)
                        .attr("stroke", "red");

                    this.updateMarkers(group, xAttribute, yAttribute);
                    return group;
                },
                update => this.updateMarkers(update, xAttribute, yAttribute),
                exit => exit.remove()
            )
    }

    clear = function(){
        d3.select(this.el).selectAll("*").remove();
    }
}
export default ScatterplotD3;