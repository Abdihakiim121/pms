import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Branch } from './entities/branch.entity';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(
    @InjectRepository(Branch)
    private readonly branchRepo: Repository<Branch>,
  ) {}

  findAll() {
    return this.branchRepo.find({ order: { name: 'ASC' } });
  }

  async findOne(id: number) {
    const b = await this.branchRepo.findOne({ where: { id } });
    if (!b) throw new NotFoundException('Branch not found');
    return b;
  }

  async create(dto: CreateBranchDto) {
    const branch = this.branchRepo.create({
      name: dto.name,
      location: dto.location,
      phone: dto.phone,
      isActive: dto.isActive ?? true,
    });
    return this.branchRepo.save(branch);
  }

  async update(id: number, dto: UpdateBranchDto) {
    const branch = await this.findOne(id);
    Object.assign(branch, dto);
    return this.branchRepo.save(branch);
  }

  async remove(id: number) {
    await this.branchRepo.delete(id);
    return { deleted: id };
  }
}
